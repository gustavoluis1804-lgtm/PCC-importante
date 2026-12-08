import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import departamentosService from '../services/departamentosService';
import usuariosService from '../services/usuariosService';
import materiaisService from '../services/materiaisService';
import estoquesService from '../services/estoquesService';
import movimentacoesService from '../services/movimentacoesService';
import clientesService from '../services/clientesService';
import produtosService from '../services/produtosService';
import pedidosService from '../services/pedidosService';
import itensPedidoService from '../services/itensPedidoService';
import linhasProducaoService from '../services/linhasProducaoService';
import ordensProducaoService from '../services/ordensProducaoService';
import registrosProducaoService from '../services/registrosProducaoService';
import entregasService from '../services/entregasService';
import alertasService from '../services/alertasService';

export const TABLE_SERVICES = {
  departamentos: departamentosService,
  usuarios: usuariosService,
  materiais: materiaisService,
  estoques: estoquesService,
  movimentacoes_estoque: movimentacoesService,
  clientes: clientesService,
  produtos: produtosService,
  pedidos: pedidosService,
  itens_pedido: itensPedidoService,
  linhas_producao: linhasProducaoService,
  ordens_producao: ordensProducaoService,
  registros_producao: registrosProducaoService,
  entregas: entregasService,
  alertas: alertasService,
};

export const ALL_TABLE_KEYS = Object.keys(TABLE_SERVICES);

const EMPTY_TABLES = ALL_TABLE_KEYS.reduce((acc, key) => {
  acc[key] = [];
  return acc;
}, {});

const ControlTowerContext = createContext(null);

export function ControlTowerProvider({ children }) {
  const [tables, setTables] = useState(EMPTY_TABLES);
  const [loadingByTable, setLoadingByTable] = useState({});
  const [errorsByTable, setErrorsByTable] = useState({});
  const [loadedTables, setLoadedTables] = useState({});
  const fetchedRef = useRef(new Set());
  const inFlightRef = useRef({});

  const loadTables = useCallback(async (keys = ALL_TABLE_KEYS, { force = false } = {}) => {
    const uniqueKeys = [...new Set(keys)].filter((k) => TABLE_SERVICES[k]);
    if (uniqueKeys.length === 0) return;

    const toFetch = uniqueKeys.filter((k) => {
      if (inFlightRef.current[k]) return false;
      if (force) return true;
      return !fetchedRef.current.has(k);
    });

    if (toFetch.length === 0) return;

    toFetch.forEach((k) => {
      inFlightRef.current[k] = true;
    });

    setLoadingByTable((prev) => {
      const next = { ...prev };
      toFetch.forEach((k) => {
        next[k] = true;
      });
      return next;
    });

    const results = await Promise.allSettled(
      toFetch.map(async (key) => {
        const rows = await TABLE_SERVICES[key].listar();
        return { key, rows };
      })
    );

    const nextTables = {};
    const nextErrors = {};
    const nextLoaded = {};

    results.forEach((res, idx) => {
      const key = toFetch[idx];
      inFlightRef.current[key] = false;
      if (res.status === 'fulfilled') {
        nextTables[key] = res.value.rows;
        nextErrors[key] = null;
        nextLoaded[key] = true;
        fetchedRef.current.add(key);
      } else {
        nextErrors[key] = res.reason?.message || `Erro ao carregar ${key}`;
      }
    });

    setTables((prev) => ({ ...prev, ...nextTables }));
    setErrorsByTable((prev) => ({ ...prev, ...nextErrors }));
    setLoadedTables((prev) => ({ ...prev, ...nextLoaded }));
    setLoadingByTable((prev) => {
      const next = { ...prev };
      toFetch.forEach((k) => {
        next[k] = false;
      });
      return next;
    });
  }, []);

  const refreshTables = useCallback(
    (keys = ALL_TABLE_KEYS) => loadTables(keys, { force: true }),
    [loadTables]
  );

  // Carrega dados básicos de cabeçalho/notificações na inicialização
  useEffect(() => {
    loadTables(['departamentos', 'alertas']);
  }, [loadTables]);

  return (
    <ControlTowerContext.Provider
      value={{
        tables,
        loadingByTable,
        errorsByTable,
        loadedTables,
        loadTables,
        refreshTables,
      }}
    >
      {children}
    </ControlTowerContext.Provider>
  );
}

export function useControlTower() {
  const ctx = useContext(ControlTowerContext);
  if (!ctx) {
    throw new Error('useControlTower deve ser utilizado dentro de ControlTowerProvider.');
  }
  return ctx;
}
