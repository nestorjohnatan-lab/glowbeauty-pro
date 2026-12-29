import fs from 'fs';
import path from 'path';
import {
  BeautyProProfile,
  BeautyService,
  Appointment,
  WhatsAppTemplate,
  ClientTechnicalNote
} from '../types.ts';
import {
  INITIAL_PRO_PROFILE,
  INITIAL_SERVICES,
  INITIAL_APPOINTMENTS,
  INITIAL_TEMPLATES,
  INITIAL_CLIENT_TECHNICAL_NOTES
} from '../data/initialData.ts';

interface ServerStorageState {
  profile: BeautyProProfile;
  services: BeautyService[];
  appointments: Appointment[];
  templates: WhatsAppTemplate[];
  technicalNotes: Record<string, ClientTechnicalNote>;
  lastSavedAt: string;
}

const PRIMARY_BACKUP_PATH = path.join(process.cwd(), 'data', 'glow_backup.json');
const SECONDARY_BACKUP_PATH = path.join('/tmp', 'glow_backup.json');

// Memory cache initialized with initial data
let inMemoryState: ServerStorageState = {
  profile: INITIAL_PRO_PROFILE,
  services: INITIAL_SERVICES,
  appointments: INITIAL_APPOINTMENTS,
  templates: INITIAL_TEMPLATES,
  technicalNotes: INITIAL_CLIENT_TECHNICAL_NOTES,
  lastSavedAt: new Date().toISOString()
};

function ensureDir(filePath: string) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch {}
}

export function loadBackupFromFile(): ServerStorageState {
  for (const filePath of [PRIMARY_BACKUP_PATH, SECONDARY_BACKUP_PATH]) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.profile && parsed.profile.name) {
          inMemoryState = {
            ...inMemoryState,
            ...parsed
          };
          return inMemoryState;
        }
      }
    } catch (err) {
      console.warn(`Failed reading server backup from ${filePath}:`, err);
    }
  }
  return inMemoryState;
}

export function persistBackupToFile() {
  inMemoryState.lastSavedAt = new Date().toISOString();
  const serialized = JSON.stringify(inMemoryState, null, 2);

  let saved = false;
  try {
    ensureDir(PRIMARY_BACKUP_PATH);
    fs.writeFileSync(PRIMARY_BACKUP_PATH, serialized, 'utf8');
    saved = true;
  } catch (err) {
    console.warn('Failed saving primary backup file, falling back to /tmp:', err);
  }

  if (!saved) {
    try {
      ensureDir(SECONDARY_BACKUP_PATH);
      fs.writeFileSync(SECONDARY_BACKUP_PATH, serialized, 'utf8');
    } catch (err) {
      console.warn('Failed saving secondary backup file to /tmp:', err);
    }
  }
}

// Initialize on module load
loadBackupFromFile();

// ----------------------------------------------------
// Profile
// ----------------------------------------------------
export function getBackupProfile(): BeautyProProfile {
  return inMemoryState.profile;
}
