# React + TypeScript + Vite + shadcn/ui

This is a template for a new Vite project with React, TypeScript, and shadcn/ui.

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `src/components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button"
```

## API Gateway

El cliente debe consumir el backend a traves de variables de entorno.

1. Crea `src/client/.env` a partir de `src/client/.env.example`.
2. Configura `VITE_API_GATEWAY_URL` con la URL real del API Gateway.

Ejemplo local:

```bash
VITE_API_GATEWAY_URL=http://localhost:3000
```
