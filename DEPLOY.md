# Publicación

## GitHub

```bash
git init
git add .
git commit -m "Versión inicial PWA préstamos"
git branch -M main
git remote add origin https://github.com/beorleguin/prestamos.git
git push -u origin main
```

Si el repositorio ya tiene archivos:

```bash
git remote add origin https://github.com/beorleguin/prestamos.git
git fetch origin
git branch -M main
git pull origin main --allow-unrelated-histories
git add .
git commit -m "Versión inicial PWA préstamos"
git push -u origin main
```

## Supabase

1. Crear un proyecto nuevo.
2. Abrir SQL Editor.
3. Ejecutar `supabase/schema.sql`.
4. Copiar URL y anon key en `.env.local`.

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

## Vercel

1. Importar `beorleguin/prestamos`.
2. Framework: Next.js.
3. Agregar las dos variables de entorno.
4. Deploy.
