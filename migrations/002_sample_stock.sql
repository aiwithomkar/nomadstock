INSERT INTO public.locations(location_id,name,country) VALUES ('west','West depot','Demo'),('east','East depot','Demo');
INSERT INTO public.categories(category_id,name) VALUES ('sup','Supplies');
INSERT INTO public.users(user_id,full_name,role) VALUES ('owner','Demo Owner','Owner');
INSERT INTO public.inventory_items(item_id,name,category_id,location_id,quantity,updated_by) VALUES ('sample-box','Packing box','sup','west',12,'Demo Owner');
