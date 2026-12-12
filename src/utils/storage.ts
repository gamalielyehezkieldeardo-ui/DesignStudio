import { BrandKit, Folder, MembershipState, Project, UploadedAsset } from '../types/studio';
import { createSeedProjects, DEFAULT_BRAND_KITS, SAMPLE_MEDIA } from '../data/templates';
import { normalizeMembership } from './membership';

const DB_NAME = 'DesignStudioDB';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';

export const DEFAULT_MEMBERSHIP: MembershipState = {
  tier: 'starter',
  pendingTier: null,
  paymentSubmittedAt: null,
  activatedAt: null,
  expiresAt: null,
};

export interface StudioWorkspaceData {
  projects: Project[];
  folders: Folder[];
  brandKits: BrandKit[];
  uploads: UploadedAsset[];
  membership?: MembershipState;
}

const FALLBACK_KEY = 'designstudio_workspace_v1';

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getDefaultWorkspace(): StudioWorkspaceData {
  return {
    projects: createSeedProjects(),
    folders: [
      { id: 'folder-work', name: 'Client & Product' },
      { id: 'folder-campaigns', name: 'Social Campaigns' },
    ],
    brandKits: DEFAULT_BRAND_KITS,
    uploads: SAMPLE_MEDIA,
    membership: { ...DEFAULT_MEMBERSHIP },
  };
}

export async function loadWorkspace(): Promise<StudioWorkspaceData> {
  const db = await openDatabase();
  if (db) {
    try {
      const data = await new Promise<StudioWorkspaceData | undefined>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get('main');
        req.onsuccess = () => resolve(req.result as StudioWorkspaceData | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (data && Array.isArray(data.projects)) {
        return {
          projects: data.projects,
          folders: data.folders || [],
          brandKits: data.brandKits?.length ? data.brandKits : DEFAULT_BRAND_KITS,
          uploads: data.uploads?.length ? data.uploads : SAMPLE_MEDIA,
          membership: normalizeMembership(data.membership),
        };
      }
    } catch {
      // Fall through to LocalStorage
    }
  }

  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudioWorkspaceData;
      if (parsed && Array.isArray(parsed.projects)) {
        return {
          ...parsed,
          membership: normalizeMembership(parsed.membership),
        };
      }
    }
  } catch {
    // Ignore parse error
  }

  const defaults = getDefaultWorkspace();
  await saveWorkspace(defaults);
  return defaults;
}

export async function saveWorkspace(data: StudioWorkspaceData): Promise<void> {
  const db = await openDatabase();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(data, 'main');
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      return;
    } catch {
      // Fallback to localStorage
    }
  }

  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
  } catch {
    // Storage quota exceeded on localStorage fallback
  }
}
