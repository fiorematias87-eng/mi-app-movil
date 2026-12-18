-- PLANTILLA CLIENTE NUEVO - COPIA IDENTICA DE LO DE FIORE
-- Crear buckets
insert into storage.buckets (id, name, public) values
('imagenes','imagenes', true),
('productos','productos', true),
('repartidores_assets','repartidores_assets', true),
('historias','historias', true)
on conflict (id) do nothing;

-- 1. CATEGORIAS
create table if not exists public.categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  emoji text default '🍕',
  orden integer default 0,
  activa boolean default true,
  created_at timestamptz default now()
);

-- 2. PRODUCTOS
create table if not exists public.productos (
  id uuid primary key default gen_random_uuid(),
  categoria_id uuid references public.categorias(id) on delete set null,
  nombre text not null,
  descripcion text,
  precio numeric not null default 0,
  imagen_url text,
  disponible boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. PEDIDOS
create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  cliente text,
  cliente_nombre text,
  cliente_telefono text,
  cliente_direccion text,
  direccion text,
  entre_calles text,
  lat numeric,
  lng numeric,
  estado text default 'pendiente',
  items jsonb not null default '[]'::jsonb,
  subtotal numeric default 0,
  costo_envio numeric default 0,
  impuestos numeric default 0,
  total numeric default 0,
  metodo_pago text default 'efectivo',
  metodo_entrega text,
  paga_con text,
  notas text,
  notasAdmin text,
  repartidorId text,
  repartidorNombre text,
  repartidor_id text,
  repartidor_nombre text,
  createdAt timestamptz default now(),
  updatedAt timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  creado_en timestamptz default now()
);

-- 4. REPARTIDORES
create table if not exists public.repartidores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text,
  usuario text,
  pin text,
  estado text default 'disponible',
  activo boolean default true,
  foto_perfil text,
  foto_portada text,
  created_at timestamptz default now()
);

-- 5. PUNTOS CLIENTES (Juego de puntos)
create table if not exists public.puntos_clientes (
  telefono text primary key,
  puntos integer not null default 0,
  updated_at timestamptz default now()
);

-- 6. TIENDA_CONFIG - Aca va nombre, logo, portada, pagos, colores
create table if not exists public.tienda_config (
  id text primary key default 'store',
  nombre text not null default 'Nuevo Local',
  descripcion text default 'Rotisería y Comidas',
  subtitulo text default 'Las mejores comidas caseras',
  logo_url text default '',
  portada_url text default '',
  direccion text default '',
  telefono text default '',
  banco text default '',
  titular_nombre text default '',
  titular_cuit text default '',
  alias text default '',
  cbu_cvu text default '',
  abierto boolean default true,
  hora_apertura text default '10:00',
  hora_cierre text default '23:00',
  horario_apertura text default '10:00',
  horario_cierre text default '23:00',
  mensaje_cerrado text default 'El local está cerrado por el momento.',
  recibe_pedidos boolean not null default true,
  puntos_juego_activo boolean default false,
  puntos_requeridos integer default 1000,
  puntos_premio_producto_id uuid references public.productos(id) on delete set null,
  puntos_por_peso numeric default 0.01,
  tema_preset text default 'cyber-dark',
  color_primario text default '#06b6d4',
  color_secundario text default '#3b82f6',
  color_fondo text default '#0f172a',
  color_card text default '#1e293b',
  color_texto text default '#ffffff',
  color_superficie text default '#1e293b',
  updated_at timestamptz default now()
);

-- 7. HISTORIAS
create table if not exists public.historias (
  id uuid primary key default gen_random_uuid(),
  tienda_id text,
  imagen_url text not null,
  titulo text,
  subtitulo text,
  producto_relacionado_id uuid references public.productos(id) on delete set null,
  duracion_segundos integer default 5,
  orden integer default 0,
  activa boolean default true,
  creado_en timestamptz not null default timezone('utc', now()),
  expira_en timestamptz default (now() + '24:00:00'::interval)
);
alter table public.historias add constraint historias_tienda_fk foreign key (tienda_id) references public.tienda_config(id) on delete cascade;

-- Crear fila inicial de la tienda (vacia, para que el cliente la edite)
insert into public.tienda_config (id, nombre) values ('store', 'Nuevo Local')
on conflict (id) do nothing;

-- ACTIVAR RLS Y POLITICAS SIMPLES (1 sola por tabla, para no duplicar como tenes ahora)
alter table public.categorias enable row level security;
alter table public.productos enable row level security;
alter table public.pedidos enable row level security;
alter table public.repartidores enable row level security;
alter table public.puntos_clientes enable row level security;
alter table public.tienda_config enable row level security;
alter table public.historias enable row level security;

create policy "public_all" on public.categorias for all to public using (true) with check (true);
create policy "public_all" on public.productos for all to public using (true) with check (true);
create policy "public_all" on public.pedidos for all to public using (true) with check (true);
create policy "public_all" on public.repartidores for all to public using (true) with check (true);
create policy "public_all" on public.puntos_clientes for all to anon, authenticated using (true) with check (true);
create policy "public_all" on public.tienda_config for all to public using (true) with check (true);
create policy "public_all" on public.historias for all to public using (true) with check (true);

-- STORAGE: que cualquiera pueda ver/subir/borrar en sus buckets
create policy "storage_public" on storage.objects for all to public using (true) with check (true);
