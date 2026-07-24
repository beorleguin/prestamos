# Mis Préstamos PWA

Prototipo funcional en Next.js 14, TypeScript y CSS responsive, preparado para Vercel y Supabase.

## Incluye

- Dashboard de préstamos, saldos y vencimientos.
- Clientes en tabla paginada con búsqueda por nombre, DNI o teléfono.
- Alta de préstamo para cliente nuevo o existente.
- Registro separado de “Nuevo pago”.
- Pagos parciales, anticipados, menores o mayores a una cuota.
- Aplicación automática del excedente a cuotas siguientes.
- Edición del importe y fecha de cada cuota.
- Historial de movimientos dentro de cada cuota.
- Vista detallada del préstamo y finalización automática al cancelar el saldo.
- Configuración PWA y esquema SQL para Supabase.

## Ejecutar

```bash
npm install
npm run dev
```

Abrir `http://localhost:3000`.

## Supabase

Ejecutar `supabase/schema.sql` en SQL Editor. La interfaz actual utiliza datos de demostración en memoria; el esquema ya contempla clientes, préstamos, cuotas y movimientos de pagos parciales.
