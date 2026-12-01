# NomadStock

Multi-location inventory and stock transfers with React, Vite, InsForge and PostgreSQL.

![Depot dashboard with inventory balances and a travel checklist](docs/dashboard.png)

## Follow a stock transfer

Open **Items**, select the transfer action for **Packing box**, enter a quantity and confirm. Compare the two balances, then open **History** to see the movement. The browser retains both balances when you reload.

<details><summary>View the stock-transfer dialog</summary>

![Moving three sample packing boxes between depots](docs/transfer.png)

</details>

## Run locally

Node 22.12+ and npm.

```sh
npm ci
npm run dev
```

For database mode, apply the SQL files in order to a disposable InsForge project. Set VITE_INSFORGE_URL and VITE_INSFORGE_ANON_KEY using its public client settings and restart Vite. The role picker is for demonstration. Use the browser mode to try the entire flow without a cloud project.

## Source layout

[App.tsx](App.tsx) connects the views in [views/](views/) to the shared [store](store.ts). [components/](components/) contains the navigation and inventory table. [services/](services/) contains the local and InsForge data adapters. The [PostgreSQL migrations](migrations/) define the inventory tables, transfer function and sample records.

## Verify

```sh
npm test
npm run build
npx tsc --noEmit
```
