import { supabase } from './supabase';
import type { Database, InfoLocal, Producto } from './types';
export type { InfoLocal, Producto } from './types';

type ConfigTableName = 'shop_config' | 'configuracion';
type ProductoInsert = Database['public']['Tables']['productos']['Insert'];
type ProductoUpdate = Database['public']['Tables']['productos']['Update'];
type ShopConfigInsert = Database['public']['Tables']['shop_config']['Insert'];

type ConfigRowShape = {
  negocio_id?: string;
  info_local?: Partial<InfoLocal>;
  categorias?: string[];
};

type ConfigPayload = ConfigRowShape;

type MaybeSingleResult<T> = Promise<{ data: T | null; error: Error | null }>;

type ConfigTenantQuery = {
  select(columns: string): {
    eq(column: string, value: string): { maybeSingle(): MaybeSingleResult<ConfigRowShape> };
    maybeSingle(): MaybeSingleResult<ConfigRowShape>;
  };
};

type UpsertTenantQuery = {
  upsert(payload: unknown, options?: { onConflict?: string }): Promise<{ error: Error | null }>;
};

type InsertProductoQuery = {
  insert(payload: unknown): {
    select(): {
      maybeSingle(): Promise<{ data: Record<string, unknown> | null; error: Error | null }>;
    };
  };
};

type UpdateProductoQuery = {
  update(payload: unknown): {
    eq(column: string, value: string): {
      eq(column: string, value: string): Promise<{ error: Error | null }>;
    };
  };
};

type DeleteTenantProductsQuery = {
  delete(): {
    eq(column: string, value: string): Promise<{ error: Error | null }>;
  };
};

type InsertManyProductosQuery = {
  insert(payload: ProductoInsert[]): Promise<{ error: Error | null }>;
};

const CONFIG_TABLES = ['shop_config', 'configuracion'] as const satisfies readonly ConfigTableName[];
const PRODUCTOS_TABLE = 'productos' as const;
const STORAGE_BUCKET = 'imagenes' as const;

export interface ShopConfigData {
  infoLocal: Partial<InfoLocal> | undefined;
  productos: Producto[];
  categorias: string[];
}

type RealtimeCallback = (data: ShopConfigData) => void;

type RealtimeSubscriptionEntry = {
  callbacks: Set<RealtimeCallback>;
  latestConfig: Partial<ShopConfigData> | undefined;
  latestProductos: Producto[];
  productosChannel: ReturnType<typeof supabase.channel> | null;
  configChannel: ReturnType<typeof supabase.channel> | null;
  pollTimer: number | null;
  initialized: boolean;
};

const subscriptionRegistry = new Map<string, RealtimeSubscriptionEntry>();

export const infoLocalPorDefecto: InfoLocal = {
  nombre: 'Mi Local',
  descripcion: 'Delicias caseras y atención rápida',
  direccion: 'Av. Siempre Viva 742',
  telefonoWhatsApp: '54911120345678',
  costoEnvio: 500,
  portadaUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80',
  avatarUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=400&q=80',
  cbuCvu: '0000003100000000000000',
  alias: 'mi.local',
  titularCuenta: 'Mi Local',
  instagram: '',
  facebook: '',
};

export const productosPorDefecto: Producto[] = [
  {
    id: 'prod_1',
    nombre: 'Pizza Especial',
    descripcion: 'Salsa de tomate, muzzarella y jamón',
    precio: 1800,
    categoria: 'pizzas',
    imagen: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=500&q=80',
    hidden: false,
  },
  {
    id: 'prod_2',
    nombre: 'Limonada',
    descripcion: 'Refrescante y natural',
    precio: 700,
    categoria: 'bebidas',
    imagen: 'https://images.unsplash.com/photo-1621506289937-a8e4df240d0b?auto=format&fit=crop&w=500&q=80',
    hidden: false,
  },
];

export const categoriesPorDefecto: string[] = ['pizzas', 'bebidas', 'postres'];

const mapProductoRow = (row: Record<string, unknown>): Producto => ({
  id: typeof row.id === 'string' ? row.id : '',
  nombre: typeof row.nombre === 'string' ? row.nombre : '',
  descripcion: typeof row.descripcion === 'string' ? row.descripcion : '',
  precio: Number(row.precio ?? 0),
  categoria: typeof row.categoria === 'string' ? row.categoria : '',
  imagen: typeof row.imagen === 'string' ? row.imagen : '',
  hidden: row.hidden === true,
  activo: row.activo === true,
  negocio_id: typeof row.negocio_id === 'string' ? row.negocio_id : undefined,
});

const generateId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `prod_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;
};

const ensureNegocioId = (negocioId?: string): string => {
  if (!negocioId?.trim()) {
    throw new Error('Cargando datos del negocio... Por favor reintenta en un momento.');
  }

  return negocioId;
};

export const uploadImageToSupabaseStorage = async (
  file: File,
  negocioId?: string,
  tipo: 'portada' | 'avatar' | 'producto' = 'producto',
  productId?: string,
): Promise<string> => {
  const tenantId = ensureNegocioId(negocioId);
  const extension = file.name.includes('.') ? file.name.split('.').pop() ?? 'jpg' : 'jpg';
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const folder = tipo === 'producto' ? 'productos' : tipo;
  const objectPath = `${tenantId}/${folder}/${productId ?? 'general'}/${safeName}`;

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type || 'application/octet-stream',
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'No se pudo subir la imagen al almacenamiento de Supabase.');
  }

  const publicUrlResult = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(uploadData?.path ?? objectPath);

  if (!publicUrlResult.data?.publicUrl) {
    throw new Error('No se pudo obtener la URL pública de la imagen subida.');
  }

  return publicUrlResult.data.publicUrl;
};

const isMissingTableError = (error: { code?: string; message?: string } | null): boolean => {
  const code = error?.code ?? '';
  const message = error?.message ?? '';
  return code === '42P01' || code === 'PGRST205' || /does not exist|relation/i.test(message);
};

const normalizeInfoLocal = (
  value?: Partial<InfoLocal> | Record<string, unknown> | null,
): Partial<InfoLocal> | undefined => {
  if (!value) {
    return undefined;
  }

  const rawValue = value as Record<string, unknown>;
  const titularCuenta =
    typeof rawValue.titularCuenta === 'string'
      ? rawValue.titularCuenta
      : typeof rawValue.titular === 'string'
        ? rawValue.titular
        : typeof rawValue.titular_cuenta === 'string'
          ? rawValue.titular_cuenta
          : '';

  return {
    ...(value as Partial<InfoLocal>),
    titularCuenta,
    titular: titularCuenta,
    titular_cuenta: titularCuenta,
  } as Partial<InfoLocal>;
};

const readConfigForTenant = async (
  tableName: ConfigTableName,
  negocioId?: string,
): Promise<{ data: ConfigRowShape | null; error: Error | null }> => {
  const query = supabase.from(tableName as keyof Database['public']['Tables']) as unknown as ConfigTenantQuery;
  const baseQuery = query.select('info_local, categorias');
  const result = negocioId
    ? await baseQuery.eq('negocio_id', negocioId).maybeSingle()
    : await baseQuery.maybeSingle();

  return result;
};

const saveConfigForTenant = async (payload: ConfigPayload, negocioId?: string) => {
  const tenantId = ensureNegocioId(negocioId);

  const normalizedInfoLocal = normalizeInfoLocal(payload.info_local as Partial<InfoLocal> | undefined);
  const configPayload: ConfigPayload = {
    ...payload,
    info_local: normalizedInfoLocal,
    negocio_id: tenantId,
  };

  for (const tableName of CONFIG_TABLES) {
    const upsertQuery = supabase.from(tableName as keyof Database['public']['Tables']) as unknown as UpsertTenantQuery;
    const { error } = await upsertQuery.upsert(configPayload as unknown as ShopConfigInsert, {
      onConflict: 'negocio_id',
    });

    if (error) {
      throw error;
    }
  }
};

export const getShopConfigData = async (negocioId?: string): Promise<ShopConfigData> => {
  const tenantId = ensureNegocioId(negocioId);

  let configData: ConfigPayload | null = null;
  let configError: Error | null = null;

  for (const tableName of CONFIG_TABLES) {
    const response = await readConfigForTenant(tableName, tenantId);

    if (!response.error && response.data) {
      const rawConfig = response.data as Record<string, unknown>;
      const nextInfoLocal = normalizeInfoLocal(rawConfig['info_local'] as Partial<InfoLocal> | undefined);
      const nextCategorias = rawConfig['categorias'] as string[] | undefined;

      const mergedConfig: ConfigPayload = {
        info_local: nextInfoLocal ?? configData?.info_local ?? undefined,
        categorias: Array.isArray(nextCategorias) ? nextCategorias : configData?.categorias,
      };

      configData = mergedConfig;
      continue;
    }

    if (response.error && !isMissingTableError(response.error)) {
      configError = response.error as Error;
      break;
    }
  }

  if (configError) {
    throw configError;
  }

  const productosQuery = supabase
    .from(PRODUCTOS_TABLE)
    .select('*')
    .eq('negocio_id', tenantId);

  const { data: productosSnap, error: productosError } = await productosQuery;

  if (productosError) {
    throw productosError;
  }

  const productosFromCol: Producto[] = Array.isArray(productosSnap)
    ? productosSnap.map(mapProductoRow)
    : [];

  return {
    infoLocal: { ...infoLocalPorDefecto, ...(configData?.info_local ?? {}) },
    productos: productosFromCol,
    categorias: Array.isArray(configData?.categorias) && configData.categorias.length ? configData.categorias : categoriesPorDefecto,
  };
};

export type SaveShopConfigDataPayload = Partial<ShopConfigData>;

export const saveProductosToCollection = async (nuevosProductos: Producto[], negocioId?: string): Promise<void> => {
  const tenantId = ensureNegocioId(negocioId);

  const productosPayload: ProductoInsert[] = nuevosProductos.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precio: Number(p.precio ?? 0),
    categoria: p.categoria,
    imagen: p.imagen,
    activo: p.activo ?? false,
    hidden: p.hidden ?? false,
    negocio_id: tenantId,
  }));

  const clearQuery = supabase.from(PRODUCTOS_TABLE as keyof Database['public']['Tables']) as unknown as DeleteTenantProductsQuery;
  const clearResult = await clearQuery.delete().eq('negocio_id', tenantId);
  if (clearResult.error) {
    throw clearResult.error;
  }

  const insertQuery = supabase.from(PRODUCTOS_TABLE as keyof Database['public']['Tables']) as unknown as InsertManyProductosQuery;
  const insertResult = await insertQuery.insert(productosPayload as unknown as ProductoInsert[]);
  if (insertResult.error) {
    throw insertResult.error;
  }
};

export const saveShopConfigData = async (
  payload: SaveShopConfigDataPayload,
  negocioId?: string,
): Promise<boolean> => {
  const tenantId = ensureNegocioId(negocioId);

  if (payload.productos !== undefined) {
    await saveProductosToCollection(payload.productos, tenantId);
  }

  if (payload.infoLocal !== undefined || payload.categorias !== undefined) {
    const configPayload: Record<string, unknown> = {};
    if (payload.infoLocal !== undefined) configPayload.info_local = payload.infoLocal;
    if (payload.categorias !== undefined) configPayload.categorias = payload.categorias;

    await saveConfigForTenant(configPayload, tenantId);
  }

  return true;
};

export const crearProducto = async (producto: Omit<Producto, 'id'> & { id?: string }, negocioId?: string): Promise<Producto> => {
  const tenantId = ensureNegocioId(negocioId);

  const nuevoProducto: ProductoInsert = {
    id: producto.id ?? generateId(),
    nombre: producto.nombre,
    descripcion: producto.descripcion,
    precio: Number(producto.precio ?? 0),
    categoria: producto.categoria,
    imagen: producto.imagen,
    activo: producto.activo ?? false,
    hidden: producto.hidden ?? false,
    negocio_id: tenantId,
  };

  const productosQuery = supabase.from(PRODUCTOS_TABLE as keyof Database['public']['Tables']) as unknown as InsertProductoQuery;
  const { data, error } = await productosQuery
    .insert(nuevoProducto as unknown as ProductoInsert)
    .select()
    .maybeSingle();
  if (error) {
    throw error;
  }
  return mapProductoRow((data ?? {}) as Record<string, unknown>);
};

export const actualizarProducto = async (id: string, cambios: Partial<Producto>, negocioId?: string): Promise<boolean> => {
  const tenantId = ensureNegocioId(negocioId);

  const payload = { ...cambios, negocio_id: tenantId };
  const query = supabase.from(PRODUCTOS_TABLE as keyof Database['public']['Tables']) as unknown as UpdateProductoQuery;
  const { error } = await query
    .update(payload as unknown as ProductoUpdate)
    .eq('id', id)
    .eq('negocio_id', tenantId);

  if (error) {
    console.error('Error actualizando producto en Supabase:', error);
    return false;
  }
  return true;
};

export const eliminarProducto = async (id: string, negocioId?: string): Promise<boolean> => {
  const tenantId = ensureNegocioId(negocioId);

  const query = supabase.from(PRODUCTOS_TABLE).delete().eq('id', id).eq('negocio_id', tenantId);

  const { error } = await query;
  if (error) {
    console.error('Error eliminando producto en Supabase:', error);
    return false;
  }
  return true;
};

export const saveCatalogData = async (
  nuevosProductos: Producto[],
  infoLocal: Partial<InfoLocal> | undefined,
  categorias: string[],
  negocioId?: string,
): Promise<boolean> => {
  try {
    await saveProductosToCollection(nuevosProductos, negocioId);
    await saveShopConfigData({
      infoLocal,
      categorias,
    }, negocioId);
    return true;
  } catch (error) {
    console.error('No se pudo guardar el catálogo:', error);
    return false;
  }
};

export const isAdminSessionActive = async (): Promise<boolean> => {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.warn('Error verificando sesión de Supabase:', error);
    return false;
  }
  return Boolean(data.session?.user);
};

export const subscribeShopConfigData = (callback: (data: ShopConfigData) => void, negocioId?: string) => {
  if (typeof window === 'undefined') {
    callback({
      infoLocal: infoLocalPorDefecto,
      productos: productosPorDefecto,
      categorias: categoriesPorDefecto,
    });
    return () => undefined;
  }

  const tenantKey = (negocioId ?? 'global').trim() || 'global';
  const existing = subscriptionRegistry.get(tenantKey);

  if (existing) {
    existing.callbacks.add(callback);
    if (existing.initialized) {
      const snapshot = {
        infoLocal: { ...infoLocalPorDefecto, ...(existing.latestConfig?.infoLocal ?? {}) },
        productos: existing.latestProductos,
        categorias: Array.isArray(existing.latestConfig?.categorias) && existing.latestConfig!.categorias.length
          ? existing.latestConfig!.categorias
          : categoriesPorDefecto,
      };
      callback(snapshot);
    }

    return () => {
      existing.callbacks.delete(callback);
      if (existing.callbacks.size === 0) {
        if (existing.productosChannel) {
          try {
            void supabase.removeChannel(existing.productosChannel);
          } catch {
            // ignore
          }
        }
        if (existing.configChannel) {
          try {
            void supabase.removeChannel(existing.configChannel);
          } catch {
            // ignore
          }
        }
        if (existing.pollTimer !== null && typeof window !== 'undefined') {
          window.clearInterval(existing.pollTimer);
        }
        subscriptionRegistry.delete(tenantKey);
      }
    };
  }

  const entry: RealtimeSubscriptionEntry = {
    callbacks: new Set([callback]),
    latestConfig: undefined,
    latestProductos: [],
    productosChannel: null,
    configChannel: null,
    pollTimer: null,
    initialized: false,
  };

  const emitir = () => {
    const snapshot: ShopConfigData = {
      infoLocal: { ...infoLocalPorDefecto, ...(entry.latestConfig?.infoLocal ?? {}) },
      productos: entry.latestProductos,
      categorias: Array.isArray(entry.latestConfig?.categorias) && entry.latestConfig!.categorias.length
        ? entry.latestConfig!.categorias
        : categoriesPorDefecto,
    };

    entry.callbacks.forEach((listener) => listener(snapshot));
  };

  const syncFromRemote = () => {
    void getShopConfigData(negocioId)
      .then((data) => {
        entry.latestConfig = { infoLocal: data.infoLocal, categorias: data.categorias };
        entry.latestProductos = data.productos;
        entry.initialized = true;
        emitir();
      })
      .catch((error) => {
        console.warn('Error cargando datos iniciales de Supabase:', error);
      });
  };

  const startPolling = () => {
    if (typeof window === 'undefined' || entry.pollTimer !== null) {
      return;
    }

    entry.pollTimer = window.setInterval(() => {
      void getShopConfigData(negocioId)
        .then((data) => {
          entry.latestConfig = { infoLocal: data.infoLocal, categorias: data.categorias };
          entry.latestProductos = data.productos;
          entry.initialized = true;
          emitir();
        })
        .catch(() => undefined);
    }, 5000);
  };

  subscriptionRegistry.set(tenantKey, entry);
  syncFromRemote();

  entry.productosChannel = supabase
    .channel(`realtime_productos_${tenantKey}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: PRODUCTOS_TABLE,
        ...(negocioId ? { filter: `negocio_id=eq.${negocioId}` } : {}),
      },
      (payload) => {
        const eventType = payload.eventType;
        const newRow = payload.new as Partial<Producto> | undefined;
        const oldRow = payload.old as Partial<Producto> | undefined;

        if (eventType === 'INSERT' || eventType === 'UPDATE') {
          if (newRow?.id) {
            entry.latestProductos = entry.latestProductos
              .filter((p) => p.id !== newRow.id)
              .concat(mapProductoRow(newRow as Record<string, unknown>));
          }
        } else if (eventType === 'DELETE') {
          if (oldRow?.id) {
            entry.latestProductos = entry.latestProductos.filter((p) => p.id !== oldRow.id);
          }
        }

        emitir();
      },
    )
    .subscribe((status) => {
      if (status !== 'SUBSCRIBED') {
        startPolling();
      }
    });

  entry.configChannel = supabase
    .channel(`realtime_shop_config_${tenantKey}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'shop_config',
        ...(negocioId ? { filter: `negocio_id=eq.${negocioId}` } : {}),
      },
      (payload) => {
        const newRow = payload.new as { info_local?: Partial<InfoLocal>; categorias?: string[] } | undefined;
        const oldRow = payload.old as { info_local?: Partial<InfoLocal>; categorias?: string[] } | undefined;

        if (payload.eventType === 'DELETE' && oldRow) {
          entry.latestConfig = {
            infoLocal: oldRow.info_local ?? entry.latestConfig?.infoLocal ?? undefined,
            categorias: Array.isArray(oldRow.categorias) ? oldRow.categorias : entry.latestConfig?.categorias ?? categoriesPorDefecto,
          };
          emitir();
          return;
        }

        if (newRow) {
          entry.latestConfig = {
            infoLocal: newRow.info_local ?? entry.latestConfig?.infoLocal ?? undefined,
            categorias: Array.isArray(newRow.categorias) ? newRow.categorias : entry.latestConfig?.categorias ?? categoriesPorDefecto,
          };
          emitir();
        }
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'configuracion',
        ...(negocioId ? { filter: `negocio_id=eq.${negocioId}` } : {}),
      },
      (payload) => {
        const newRow = payload.new as { info_local?: Partial<InfoLocal>; categorias?: string[] } | undefined;
        const oldRow = payload.old as { info_local?: Partial<InfoLocal>; categorias?: string[] } | undefined;

        if (payload.eventType === 'DELETE' && oldRow) {
          entry.latestConfig = {
            infoLocal: oldRow.info_local ?? entry.latestConfig?.infoLocal ?? undefined,
            categorias: Array.isArray(oldRow.categorias) ? oldRow.categorias : entry.latestConfig?.categorias ?? categoriesPorDefecto,
          };
          emitir();
          return;
        }

        if (newRow) {
          entry.latestConfig = {
            infoLocal: newRow.info_local ?? entry.latestConfig?.infoLocal ?? undefined,
            categorias: Array.isArray(newRow.categorias) ? newRow.categorias : entry.latestConfig?.categorias ?? categoriesPorDefecto,
          };
          emitir();
        }
      },
    )
    .subscribe((status) => {
      if (status !== 'SUBSCRIBED') {
        startPolling();
      }
    });

  return () => {
    entry.callbacks.delete(callback);
    if (entry.callbacks.size === 0) {
      if (entry.productosChannel) {
        try {
          void supabase.removeChannel(entry.productosChannel);
        } catch {
          // ignore
        }
      }
      if (entry.configChannel) {
        try {
          void supabase.removeChannel(entry.configChannel);
        } catch {
          // ignore
        }
      }
      if (entry.pollTimer !== null && typeof window !== 'undefined') {
        window.clearInterval(entry.pollTimer);
      }
      subscriptionRegistry.delete(tenantKey);
    }
  };
};

export const verificarSuscripcion = isAdminSessionActive;
export const suscribirProductos = subscribeShopConfigData;
