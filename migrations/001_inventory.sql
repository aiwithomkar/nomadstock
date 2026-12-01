-- ============================================
-- TABLES
-- ============================================

CREATE TABLE public.categories (
    category_id text DEFAULT ('CAT-' || substr(md5(random()::text), 1, 6)) NOT NULL,
    name text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT categories_pkey PRIMARY KEY (category_id),
    CONSTRAINT categories_name_key UNIQUE (name)
);

CREATE TABLE public.locations (
    location_id text DEFAULT ('LOC-' || substr(md5(random()::text), 1, 6)) NOT NULL,
    name text NOT NULL,
    country text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT locations_pkey PRIMARY KEY (location_id),
    CONSTRAINT locations_name_key UNIQUE (name)
);

CREATE TABLE public.users (
    user_id text DEFAULT ('USR-' || substr(md5(random()::text), 1, 6)) NOT NULL,
    full_name text NOT NULL,
    role text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT users_pkey PRIMARY KEY (user_id),
    CONSTRAINT users_role_check CHECK (role = ANY (ARRAY['Owner', 'Agent']))
);

CREATE TABLE public.inventory_items (
    item_id text DEFAULT ('ITM-' || substr(md5(random()::text), 1, 6)) NOT NULL,
    name text NOT NULL,
    category_id text NOT NULL,
    location_id text NOT NULL,
    quantity integer DEFAULT 0 NOT NULL,
    expiry_date date,
    notes text,
    updated_by text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT inventory_items_pkey PRIMARY KEY (item_id),
    CONSTRAINT inventory_items_quantity_check CHECK (quantity >= 0),
    CONSTRAINT inventory_items_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(category_id),
    CONSTRAINT inventory_items_location_id_fkey FOREIGN KEY (location_id) REFERENCES public.locations(location_id)
);

CREATE TABLE public.transfer_logs (
    transfer_id text DEFAULT ('TRF-' || substr(md5(random()::text), 1, 6)) NOT NULL,
    item_id text NOT NULL,
    item_name text NOT NULL,
    from_location_id text NOT NULL,
    to_location_id text NOT NULL,
    quantity_moved integer NOT NULL,
    performed_by text NOT NULL,
    transferred_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT transfer_logs_pkey PRIMARY KEY (transfer_id),
    CONSTRAINT transfer_logs_quantity_moved_check CHECK (quantity_moved > 0),
    CONSTRAINT transfer_logs_from_location_id_fkey FOREIGN KEY (from_location_id) REFERENCES public.locations(location_id),
    CONSTRAINT transfer_logs_to_location_id_fkey FOREIGN KEY (to_location_id) REFERENCES public.locations(location_id)
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_inventory_category ON public.inventory_items (category_id);
CREATE INDEX idx_inventory_location ON public.inventory_items (location_id);
CREATE INDEX idx_inventory_name_location ON public.inventory_items (name, location_id);
CREATE INDEX idx_inventory_updated ON public.inventory_items (updated_at);
CREATE INDEX idx_transfers_item ON public.transfer_logs (item_id);
CREATE INDEX idx_transfers_date ON public.transfer_logs (transferred_at);

-- ============================================
-- FUNCTIONS
-- ============================================

CREATE OR REPLACE FUNCTION public.update_timestamp() RETURNS trigger
    LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_inventory_changes() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_payload jsonb;
  v_event text;
BEGIN
  v_event := TG_OP || '_inventory';

  IF TG_OP = 'DELETE' THEN
    v_payload := jsonb_build_object(
      'item_id', OLD.item_id,
      'operation', TG_OP
    );
  ELSE
    v_payload := jsonb_build_object(
      'item_id', NEW.item_id,
      'name', NEW.name,
      'category_id', NEW.category_id,
      'location_id', NEW.location_id,
      'quantity', NEW.quantity,
      'expiry_date', NEW.expiry_date,
      'notes', NEW.notes,
      'updated_by', NEW.updated_by,
      'created_at', NEW.created_at,
      'updated_at', NEW.updated_at,
      'operation', TG_OP
    );
  END IF;

  PERFORM realtime.publish('inventory', v_event, v_payload);

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_transfer_changes() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  PERFORM realtime.publish(
    'transfers',
    'INSERT_transfer',
    jsonb_build_object(
      'transfer_id', NEW.transfer_id,
      'item_id', NEW.item_id,
      'item_name', NEW.item_name,
      'from_location_id', NEW.from_location_id,
      'to_location_id', NEW.to_location_id,
      'quantity_moved', NEW.quantity_moved,
      'performed_by', NEW.performed_by,
      'transferred_at', NEW.transferred_at
    )
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.perform_transfer(p_item_id text, p_to_location_id text, p_quantity integer, p_performed_by text) RETURNS json
    LANGUAGE plpgsql AS $$
DECLARE
  v_source inventory_items%ROWTYPE;
  v_dest_item inventory_items%ROWTYPE;
  v_new_item_id TEXT;
  v_transfer_id TEXT;
  v_now TIMESTAMPTZ := now();
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 THEN
    RAISE EXCEPTION 'Quantity must be positive';
  END IF;
  -- Lock and fetch source item
  SELECT * INTO v_source
  FROM inventory_items
  WHERE item_id = p_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source item % not found', p_item_id;
  END IF;

  IF v_source.quantity < p_quantity THEN
    RAISE EXCEPTION 'Insufficient quantity. Available: %, Requested: %', v_source.quantity, p_quantity;
  END IF;

  IF v_source.location_id = p_to_location_id THEN
    RAISE EXCEPTION 'Cannot transfer to the same location';
  END IF;

  -- Step 1: Deduct from source
  UPDATE inventory_items
  SET quantity = quantity - p_quantity,
      updated_at = v_now,
      updated_by = p_performed_by
  WHERE item_id = p_item_id;

  -- Step 2: Check if same item exists at destination (by name + location)
  SELECT * INTO v_dest_item
  FROM inventory_items
  WHERE lower(name) = lower(v_source.name)
    AND location_id = p_to_location_id
  FOR UPDATE;

  IF FOUND THEN
    -- Merge: add quantity to existing item at destination
    UPDATE inventory_items
    SET quantity = quantity + p_quantity,
        updated_at = v_now,
        updated_by = p_performed_by
    WHERE item_id = v_dest_item.item_id;

    v_new_item_id := v_dest_item.item_id;
  ELSE
    -- Create new item at destination
    v_new_item_id := 'ITM-' || substr(md5(random()::text), 1, 6);

    INSERT INTO inventory_items (item_id, name, category_id, location_id, quantity, expiry_date, notes, updated_by, created_at, updated_at)
    VALUES (v_new_item_id, v_source.name, v_source.category_id, p_to_location_id, p_quantity, v_source.expiry_date, v_source.notes, p_performed_by, v_now, v_now);
  END IF;

  -- Step 3: Create transfer log
  v_transfer_id := 'TRF-' || substr(md5(random()::text), 1, 6);

  INSERT INTO transfer_logs (transfer_id, item_id, item_name, from_location_id, to_location_id, quantity_moved, performed_by, transferred_at)
  VALUES (v_transfer_id, p_item_id, v_source.name, v_source.location_id, p_to_location_id, p_quantity, p_performed_by, v_now);

  -- Return the transfer record
  RETURN json_build_object(
    'transfer_id', v_transfer_id,
    'item_id', p_item_id,
    'item_name', v_source.name,
    'from_location_id', v_source.location_id,
    'to_location_id', p_to_location_id,
    'quantity_moved', p_quantity,
    'performed_by', p_performed_by,
    'transferred_at', v_now,
    'destination_item_id', v_new_item_id,
    'merged', FOUND
  );
END;
$$;

-- ============================================
-- TRIGGERS
-- ============================================

CREATE TRIGGER trg_inventory_updated_at
    BEFORE UPDATE ON public.inventory_items
    FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();

CREATE TRIGGER trg_inventory_realtime
    AFTER INSERT OR UPDATE OR DELETE ON public.inventory_items
    FOR EACH ROW EXECUTE FUNCTION public.notify_inventory_changes();

CREATE TRIGGER trg_transfer_realtime
    AFTER INSERT ON public.transfer_logs
    FOR EACH ROW EXECUTE FUNCTION public.notify_transfer_changes();
