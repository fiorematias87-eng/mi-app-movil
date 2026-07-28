-- Supabase schema generated from src/types.ts
-- Run in Supabase SQL editor or psql connected to your database.

-- Extension for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Table: perfiles
CREATE TABLE IF NOT EXISTS public.perfiles (
  id text PRIMARY KEY,
  negocio_id text,
  rol text
);

-- Table: negocios
CREATE TABLE IF NOT EXISTS public.negocios (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  subdominio text NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_negocios_subdominio ON public.negocios (subdominio);

ALTER TABLE public.negocios ENABLE ROW LEVEL SECURITY;

CREATE POLICY negocios_public_select ON public.negocios
  FOR SELECT USING (true);

CREATE POLICY negocios_admins_manage ON public.negocios
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  );

INSERT INTO public.negocios (id, nombre, subdominio, activo)
VALUES ('demo-tenant', 'Negocio Demo', 'apppedidosnuevolocal', true)
ON CONFLICT (subdominio) DO NOTHING;

-- Table: productos
CREATE TABLE IF NOT EXISTS public.productos (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  descripcion text NOT NULL,
  precio numeric NOT NULL DEFAULT 0,
  categoria text NOT NULL,
  imagen text NOT NULL,
  activo boolean NOT NULL DEFAULT false,
  hidden boolean NOT NULL DEFAULT false,
  negocio_id text,
  inserted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Table: shop_config
CREATE TABLE IF NOT EXISTS public.shop_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id text,
  info_local jsonb,
  categorias text[]
);

-- Table: configuracion (alternate table used by the app)
CREATE TABLE IF NOT EXISTS public.configuracion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id text,
  info_local jsonb,
  categorias text[]
);

-- Table: pedidos
CREATE TABLE IF NOT EXISTS public.pedidos (
  id text PRIMARY KEY,
  negocio_id text NOT NULL,
  estado text,
  total numeric,
  cliente_nombre text,
  cliente_telefono text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_productos_negocio ON public.productos (negocio_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_negocio ON public.pedidos (negocio_id);
CREATE INDEX IF NOT EXISTS idx_perfiles_negocio ON public.perfiles (negocio_id);

-- Enable Row Level Security and example policies
-- Productos: public read, admins can modify
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;

CREATE POLICY productos_public_select ON public.productos
  FOR SELECT USING (true);

CREATE POLICY productos_admins_modify ON public.productos
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  );

-- Shop config: public read, admins modify
ALTER TABLE public.shop_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY shop_config_public_select ON public.shop_config
  FOR SELECT USING (true);

CREATE POLICY shop_config_admins_modify ON public.shop_config
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  );

-- Configuracion: same policies
ALTER TABLE public.configuracion ENABLE ROW LEVEL SECURITY;

CREATE POLICY configuracion_public_select ON public.configuracion
  FOR SELECT USING (true);

CREATE POLICY configuracion_admins_modify ON public.configuracion
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  );

-- Pedidos: allow inserts from clients (authenticated) but only admins can modify or view all
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to insert pedidos for their negocio (or supply negocio_id)
CREATE POLICY pedidos_insert_authenticated ON public.pedidos
  FOR INSERT WITH CHECK (
    auth.role() <> 'anonymous'
  );

-- Allow admins to select/update/delete pedidos
CREATE POLICY pedidos_admins_manage ON public.pedidos
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  );

-- Perfiles: users can insert their own profile; only admin/service role can modify others
ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY perfiles_insert_own ON public.perfiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY perfiles_select_own ON public.perfiles
  FOR SELECT USING (auth.uid() = id OR
    EXISTS (SELECT 1 FROM public.perfiles p WHERE p.id = auth.uid() AND p.rol = 'admin')
  );

CREATE POLICY perfiles_admins_manage ON public.perfiles
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid() AND p.rol = 'admin'
    )
  );

-- Notes:
-- 1) Adjust policies according to your tenancy model. Currently, admin role is inferred
--    from the `perfiles` table. Ensure that `perfiles` is populated when users sign up.
-- 2) If you want stricter rules (e.g., only allow reads for same negocio_id), change
--    the USING clauses to check negocio_id = (SELECT negocio_id FROM public.perfiles p WHERE p.id = auth.uid()).
-- 3) For server-side operations (migrations, backups), use the Service Role Key.
-- 4) After loading, test policies with the Supabase "Policies" playground and the Auth simulator.
