// Constantes d'équilibrage de Bourg-en-Boucle.
// Tout chiffre de gameplay vit ici, jamais en dur dans les formules.
const VERSION = '0.4.0';
const SAVE_KEY = 'bourg-en-boucle-save-v1'; // ne jamais renommer : les parties vivent dessous

const TICK_MS = 100;              // pas de simulation
const SAVE_EVERY_MS = 5000;
const DAY_LENGTH_SEC = 240;       // un cycle jour/nuit complet = 4 minutes
const OFFLINE_CAP_SEC = 12 * 3600;
const OFFLINE_RATE = 0.5;         // le village produit à 50 % en ton absence, sans jamais punir
const OFFLINE_JOURNAL_MIN_SEC = 60;

const CLICK_INSPIRATION = 1;
const CLICK_PROVISION_SHARE = 0.10; // la cloche donne aussi 10 % de la production/s (min 1)
const BOOST_COST = 20;              // inspiration
const BOOST_MULT = 2;
const BOOST_SEC = 60;

const MAX_JOB_LEVEL = 10;
const XP_PER_SEC = 1;
const SAVOIR_PER_LEVEL = 0.02;      // +2 % de production globale par niveau de métier permanent
const JOB_LEVEL_PROD = 0.15;        // +15 % de production par niveau dans le métier actuel
const BUILDING_LEVEL_PROD = 0.25;   // +25 % par niveau de bâtiment
const JOB_UNLOCK_LEVEL = 3;         // niveau requis dans le métier précédent pour débloquer le suivant

const EVENT_FIRST_SEC = 75;         // premier événement après ~1 min 15
const EVENT_MIN_SEC = 90;
const EVENT_MAX_SEC = 150;

const MILESTONES = [100, 500, 2500, 12000, 60000]; // valeur totale produite (pondérée) -> palier x2 à réclamer
