-- Migration 00002: fix RLS policies casting auth.uid() to text

-- Drop problematic policies if they exist
DROP POLICY IF EXISTS productos_admins_modify ON public.productos;
DROP POLICY IF EXISTS shop_config_admins_modify ON public.shop_config;
DROP POLICY IF EXISTS configuracion_admins_modify ON public.configuracion;
DROP POLICY IF EXISTS pedidos_admins_manage ON public.pedidos;
DROP POLICY IF EXISTS perfiles_admins_manage ON public.perfiles;
DROP POLICY IF EXISTS perfiles_select_own ON public.perfiles;
DROP POLICY IF EXISTS perfiles_insert_own ON public.perfiles;

-- Recreate policies casting auth.uid() to text where necessary
CREATE POLICY productos_admins_modify ON public.productos
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  );

CREATE POLICY shop_config_admins_modify ON public.shop_config
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  );

CREATE POLICY configuracion_admins_modify ON public.configuracion
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  );

CREATE POLICY pedidos_admins_manage ON public.pedidos
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  );

-- Perfiles policies
CREATE POLICY perfiles_insert_own ON public.perfiles
  FOR INSERT WITH CHECK (auth.uid()::text = id);

CREATE POLICY perfiles_select_own ON public.perfiles
  FOR SELECT USING (auth.uid()::text = id OR
    EXISTS (SELECT 1 FROM public.perfiles p WHERE p.id = auth.uid()::text AND p.rol = 'admin')
  );

CREATE POLICY perfiles_admins_manage ON public.perfiles
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles p
      WHERE p.id = auth.uid()::text AND p.rol = 'admin'
    )
  );

-- Notes: this migration only adjusts policies to compare auth.uid()::text with text columns.
