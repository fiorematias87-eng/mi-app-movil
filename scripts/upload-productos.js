import { createClient } from '@supabase/supabase-js';
import { readFile } from 'fs/promises';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY ?? '';
const TENANT_ID = process.env.VITE_TENANT_ID ?? process.env.SUPABASE_TENANT_ID ?? '';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error('Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en el entorno.');
}

if (!TENANT_ID) {
  throw new Error('Define VITE_TENANT_ID o SUPABASE_TENANT_ID con el negocio_id de destino.');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const productos = JSON.parse(await readFile(new URL('./productos-seed.json', import.meta.url), 'utf-8'));

const slugify = (text) =>
  text
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

async function subirProductos() {
  console.log(`Subiendo ${productos.length} productos a la tabla 'productos'...`);

  for (const producto of productos) {
    const id = slugify(producto.nombre);
    const payload = {
      id,
      nombre: producto.nombre,
      descripcion: producto.descripcion,
      precio: producto.precio,
      categoria: producto.categoria,
      imagen: producto.imagenUrl ?? '',
      hidden: false,
      activo: true,
      negocio_id: TENANT_ID,
    };

    const { error } = await supabase.from('productos').upsert(payload, { onConflict: 'id' });
    if (error) {
      throw error;
    }

    console.log(`  - ${producto.nombre} -> ${id}`);
  }

  console.log('Carga completa. No se ha modificado el documento shop/config.');
}

subirProductos().catch((error) => {
  console.error('Error cargando productos:', error);
  process.exit(1);
});
