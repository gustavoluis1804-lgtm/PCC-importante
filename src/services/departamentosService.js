import { createSupabaseCrudService } from './api';

/**
 * Tabela 01 — DEPARTAMENTOS (Supabase)
 */
const departamentosService = createSupabaseCrudService(
  'departamentos',
  'id_departamento'
);

export default departamentosService;
