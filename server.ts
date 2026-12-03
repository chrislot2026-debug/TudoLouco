import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const MAX_UPLOAD_BYTES = 104_857_600; // 100 MB
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const ROOT_ADMIN_EMAIL = 'chrislot2026@gmail.com';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const IMAGES_DIR = path.resolve(DATA_DIR, 'uploads_images');
const FILES_DIR = path.resolve(DATA_DIR, 'uploads_files');
const ENTITLEMENTS_PATH = path.resolve(DATA_DIR, 'entitlements.json');
const FILES_INDEX_PATH = path.resolve(DATA_DIR, 'files_index.json');

fs.mkdirSync(IMAGES_DIR, { recursive: true });
fs.mkdirSync(FILES_DIR, { recursive: true });

interface FirebaseAppletConfig {
  projectId: string;
}

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseAppletConfig: FirebaseAppletConfig = fs.existsSync(firebaseConfigPath)
  ? (JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as FirebaseAppletConfig)
  : { projectId: '' };

interface FileIndexRecord {
  fileId: string;
  storedName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  ownerUid: string;
  createdAt: string;
}

interface EntitlementRecord {
  uid: string;
  hasPaidUploadModule: boolean;
  receiptCode: string;
  amountCents: number;
  activatedAt: string;
}

function readJsonMap<T>(filePath: string): Record<string, T> {
  try {
    if (!fs.existsSync(filePath)) return {};
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, T>;
  } catch {
    return {};
  }
}

function writeJsonMap<T>(filePath: string, data: Record<string, T>): void {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function bootstrapOfficialShowcaseFile(): void {
  const sampleFileId = 'baralho-aethelgard-guia';
  const storedName = 'baralho-aethelgard-guia.txt';
  const samplePath = path.resolve(FILES_DIR, storedName);
  if (!fs.existsSync(samplePath)) {
    const guideText = [
      'TUDOLOUCO — GUIA OFICIAL DO BARALHO COLECIONADOR AETHELGARD (EDIÇÃO OURO)',
      '========================================================================',
      '',
      'Especificações da Edição Limitada:',
      '- 54 cartas exclusivas com acabamento em folha metálica dourada',
      '- Gramatura profissional 330gsm Black Core linen finish',
      '- Selo numérico de autenticidade verificado na plataforma TudoLouco',
      '',
      'Regras Rápidas de Colecionador e Conservação:',
      '1. Armazene em ambiente seco entre 18°C e 22°C.',
      '2. Utilize protetores acid-free para preservar o relevo metálico.',
      '3. Verifique o código de confiança do vendedor antes da compra.',
      '',
      'Obrigado por baixar o material oficial da loja TudoLouco.',
    ].join('\n');
    fs.writeFileSync(samplePath, guideText, 'utf8');
  }
  const index = readJsonMap<FileIndexRecord>(FILES_INDEX_PATH);
  if (!index[sampleFileId]) {
    const stat = fs.statSync(samplePath);
    index[sampleFileId] = {
      fileId: sampleFileId,
      storedName,
      originalName: 'Baralho_Aethelgard_Guia_Oficial.txt',
      mimeType: 'text/plain; charset=utf-8',
      sizeBytes: stat.size,
      ownerUid: 'official_store',
      createdAt: new Date().toISOString(),
    };
    writeJsonMap(FILES_INDEX_PATH, index);
  }
}

bootstrapOfficialShowcaseFile();

// Dedicated Gemini Decision 1 client (v1beta required)
function getDecisionsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Cache Google public certs to verify Firebase ID Tokens without IAM/Admin SDK
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const response = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!response.ok) {
    throw new Error('Falha ao obter certificados públicos de autenticação.');
  }
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/.exec(cacheControl);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await response.json()) as Record<string, string>;
  certsExpiresAt = Date.now() + maxAgeSeconds * 1000;
  return cachedCerts;
}

interface VerifiedAuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthedRequest extends Request {
  authUser?: VerifiedAuthUser;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedAuthUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Token inválido.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Algoritmo de token não suportado.');
  }
  const projectId = firebaseAppletConfig.projectId;
  if (!projectId) {
    throw new Error('Projeto Firebase não configurado.');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    throw new Error('Token expirado ou fora do escopo do projeto.');
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Chave pública do token não encontrada.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(signatureB64, 'base64url');
  if (!verifier.verify(cert, signature)) {
    throw new Error('Assinatura do token inválida.');
  }

  if (!payload.email_verified) {
    throw new Error('E-mail Google não verificado.');
  }

  return {
    uid: payload.sub,
    email: (payload.email || '').toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Autenticação Google necessária.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    req.authUser = await verifyFirebaseIdToken(token);
    next();
  } catch (error) {
    res.status(401).json({
      error: error instanceof Error ? error.message : 'Sessão inválida.',
    });
  }
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.email !== ROOT_ADMIN_EMAIL || !req.authUser.emailVerified) {
    res.status(403).json({ error: 'Acesso restrito ao administrador.' });
    return;
  }
  next();
}

function hasUploadEntitlement(uid: string, email: string): boolean {
  if (email === ROOT_ADMIN_EMAIL) return true;
  const entitlements = readJsonMap<EntitlementRecord>(ENTITLEMENTS_PATH);
  return Boolean(entitlements[uid]?.hasPaidUploadModule);
}

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, IMAGES_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.jpg';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: { fileSize: MAX_IMAGE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Envie apenas arquivos de imagem válidos (PNG, JPG, WebP).'));
      return;
    }
    cb(null, true);
  },
});

const paidFileUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, FILES_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
      cb(null, `${crypto.randomUUID()}${ext.slice(0, 12)}`);
    },
  }),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Server-side scrypt hashing for the account password field
  app.post('/api/auth/hash-password', requireAuth, (req: AuthedRequest, res: Response) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve ter entre 6 e 128 caracteres.' });
      return;
    }
    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.scryptSync(password, passwordSalt, 64).toString('hex');
    res.json({ passwordHash, passwordSalt });
  });

  // Check & Activate Paid 100 MB Upload Module
  app.get('/api/billing/status', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.authUser!.uid;
    const email = req.authUser!.email;
    const entitlements = readJsonMap<EntitlementRecord>(ENTITLEMENTS_PATH);
    res.json({
      hasPaidUploadModule: hasUploadEntitlement(uid, email),
      record: entitlements[uid] ?? null,
    });
  });

  app.post('/api/billing/activate-upload-module', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.authUser!.uid;
    const paymentMethod =
      typeof req.body?.paymentMethod === 'string' && req.body.paymentMethod.trim().length >= 2
        ? req.body.paymentMethod.trim().slice(0, 40)
        : 'PIX Instantâneo';
    const cardHolder =
      typeof req.body?.payerName === 'string' ? req.body.payerName.trim() : '';

    if (cardHolder.length < 2) {
      res.status(400).json({ error: 'Informe o nome do pagador para confirmar a contratação.' });
      return;
    }

    const receiptCode = `MOD100-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const entitlements = readJsonMap<EntitlementRecord>(ENTITLEMENTS_PATH);
    const record: EntitlementRecord = {
      uid,
      hasPaidUploadModule: true,
      receiptCode,
      amountCents: 2990,
      activatedAt: new Date().toISOString(),
    };
    entitlements[uid] = record;
    writeJsonMap(ENTITLEMENTS_PATH, entitlements);

    res.json({
      hasPaidUploadModule: true,
      planName: 'Módulo Envio 100 MB',
      amountCents: 2990,
      paymentMethod,
      receiptCode,
      activatedAt: record.activatedAt,
    });
  });

  // Admin override to grant/revoke paid 100 MB upload module
  app.post('/api/admin/set-upload-module', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
    const targetUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid.trim() : '';
    const enabled = Boolean(req.body?.enabled);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid)) {
      res.status(400).json({ error: 'ID de usuário inválido.' });
      return;
    }
    const entitlements = readJsonMap<EntitlementRecord>(ENTITLEMENTS_PATH);
    entitlements[targetUid] = {
      uid: targetUid,
      hasPaidUploadModule: enabled,
      receiptCode: enabled ? `ADMIN-${crypto.randomBytes(3).toString('hex').toUpperCase()}` : 'REVOGADO',
      amountCents: 0,
      activatedAt: new Date().toISOString(),
    };
    writeJsonMap(ENTITLEMENTS_PATH, entitlements);
    res.json({ targetUid, hasPaidUploadModule: enabled });
  });

  // Profile / Product Image Upload
  app.post(
    '/api/uploads/image',
    requireAuth,
    (req: AuthedRequest, res: Response, next: NextFunction) => {
      imageUpload.single('image')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Erro no upload da imagem.' });
          return;
        }
        next();
      });
    },
    (req: AuthedRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Nenhuma imagem recebida.' });
        return;
      }
      res.json({
        url: `/api/uploads/image/${req.file.filename}`,
        sizeBytes: req.file.size,
      });
    }
  );

  app.get('/api/uploads/image/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Nome de imagem inválido.' });
      return;
    }
    const resolved = path.resolve(IMAGES_DIR, filename);
    if (!resolved.startsWith(IMAGES_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Imagem não encontrada.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Paid 100 MB Downloadable File Upload
  app.post(
    '/api/files/upload',
    requireAuth,
    (req: AuthedRequest, res: Response, next: NextFunction) => {
      const uid = req.authUser!.uid;
      const email = req.authUser!.email;
      if (!hasUploadEntitlement(uid, email)) {
        res.status(402).json({
          error: 'Módulo pago necessário: ative o plano de 100 MB na sua conta para subir arquivos.',
        });
        return;
      }
      paidFileUpload.single('file')(req, res, (err) => {
        if (err) {
          const isTooLarge = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE';
          res.status(isTooLarge ? 413 : 400).json({
            error: isTooLarge
              ? 'Arquivo excede o limite máximo permitido de 100 MB.'
              : err instanceof Error
                ? err.message
                : 'Falha ao enviar arquivo.',
          });
          return;
        }
        next();
      });
    },
    (req: AuthedRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Nenhum arquivo foi enviado.' });
        return;
      }
      const fileId = crypto.randomUUID();
      const index = readJsonMap<FileIndexRecord>(FILES_INDEX_PATH);
      index[fileId] = {
        fileId,
        storedName: req.file.filename,
        originalName: req.file.originalname.replace(/[^\w.\-() ]+/g, '_').slice(0, 180) || 'arquivo',
        mimeType: req.file.mimetype || 'application/octet-stream',
        sizeBytes: req.file.size,
        ownerUid: req.authUser!.uid,
        createdAt: new Date().toISOString(),
      };
      writeJsonMap(FILES_INDEX_PATH, index);
      res.json({
        fileId,
        fileName: index[fileId].originalName,
        sizeBytes: req.file.size,
      });
    }
  );

  // Silent Direct Automatic File Download (Content-Disposition: attachment)
  app.get('/api/files/download/:fileId', (req: Request, res: Response) => {
    const fileId = req.params.fileId;
    if (!/^[a-zA-Z0-9_-]{4,160}$/.test(fileId)) {
      res.status(400).json({ error: 'Identificador de arquivo inválido.' });
      return;
    }
    const index = readJsonMap<FileIndexRecord>(FILES_INDEX_PATH);
    const record = index[fileId];
    if (!record) {
      res.status(404).json({ error: 'Arquivo não encontrado.' });
      return;
    }
    const resolved = path.resolve(FILES_DIR, record.storedName);
    if (!resolved.startsWith(FILES_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Arquivo indisponível no servidor.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', record.mimeType || 'application/octet-stream');
    res.download(resolved, record.originalName);
  });

  // Gemini Decision 1 (gemini-decision-1) — Seller Trust Scoring
  app.post('/api/decisions/evaluate-seller', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const decisionsAi = getDecisionsClient();
      const sellerPayload = {
        username: String(req.body?.username || '').slice(0, 80),
        handle: String(req.body?.handle || '').slice(0, 40),
        websiteDomain: String(req.body?.websiteDomain || '').slice(0, 160),
        bio: String(req.body?.bio || '').slice(0, 300),
      };

      const result = await decisionsAi.decisions.create({
        model: 'gemini-decision-1',
        input: [{ type: 'text', text: JSON.stringify(sellerPayload) }],
        questions: {
          domain_coherent: {
            type: 'noul',
            instructions:
              'Does the seller profile contain a coherent, legitimate display name, handle, and website domain without obvious spam or impersonation?',
            criteria: {
              true_description: 'Coherent seller identity and plausible website domain.',
              false_description: 'Gibberish, phishing domain, or obvious scam/impersonation attempt.',
            },
          },
          seller_trust: {
            type: 'score',
            instructions: 'Rate seller profile completeness and buyer trustworthiness from lowest to highest.',
            criteria: [
              'Incomplete or suspicious profile.',
              'Minimal profile with limited context.',
              'Clear identity and domain ready for basic listings.',
              'Complete, transparent, high-confidence storefront identity.',
            ],
          },
        },
      });

      if (!result.answers) {
        res.status(400).json({
          error: 'A avaliação foi bloqueada pelas políticas de conteúdo.',
          promptFeedback: result.prompt_feedback ?? null,
        });
        return;
      }

      const domainCheck = result.answers.domain_coherent;
      const trustRubric = result.answers.seller_trust;

      const domainProbability = domainCheck?.type === 'noul' ? domainCheck.noul : 0.5;
      const normalizedScore =
        trustRubric?.type === 'score' ? Math.round((trustRubric.score / 3) * 100) : 70;
      const confidenceScore = Math.max(
        10,
        Math.min(99, Math.round(normalizedScore * 0.7 + domainProbability * 100 * 0.3))
      );

      res.json({
        domainCoherent: domainProbability >= 0.5,
        domainProbability,
        confidenceScore,
      });
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Erro ao consultar Gemini Decision 1.',
      });
    }
  });

  // Gemini Decision 1 (gemini-decision-1) — Listing Safety, Category & Confidence Check
  app.post('/api/decisions/evaluate-listing', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const decisionsAi = getDecisionsClient();
      const listingPayload = {
        title: String(req.body?.title || '').slice(0, 140),
        description: String(req.body?.description || '').slice(0, 2000),
        priceBrl: Number(req.body?.priceCents || 0) / 100,
        externalLink: String(req.body?.externalLink || '').slice(0, 500),
        hasDownloadFile: Boolean(req.body?.hasDownloadFile),
      };

      const inputBlocks: Array<{ type: 'text'; text: string }> = [
        { type: 'text', text: JSON.stringify(listingPayload) },
      ];

      const result = await decisionsAi.decisions.create({
        model: 'gemini-decision-1',
        input: inputBlocks,
        questions: {
          is_safe_and_legitimate: {
            type: 'noul',
            instructions:
              'Is this marketplace listing safe, lawful, and free of fraud, malware claims, or deceptive pricing?',
            criteria: {
              true_description: 'Legitimate product, deck, collectible, or digital resource.',
              false_description: 'Illegal item, phishing/scam claim, or dangerous content.',
            },
          },
          category: {
            type: 'choice',
            instructions: 'Which marketplace category best fits this listing?',
            criteria: {
              arquivos_digitais: 'Downloadable files, software, templates, or digital guides.',
              baralhos_colecionaveis: 'Card decks, tarot, board games, rare cards, or collectibles.',
              casa_arte: 'Art pieces, ceramics, decor, lighting, or furniture.',
              eletronicos_audio: 'Cameras, headphones, audio gear, hardware, or electronics.',
              moda_acessorios: 'Clothing, watches, jewelry, or bags.',
              raridades_bizarro: 'Unusual, eccentric, luxury oddities, or one-of-a-kind items.',
              outros: 'Anything outside the specific categories above.',
            },
          },
          listing_confidence: {
            type: 'score',
            instructions: 'Rate buyer confidence based on clarity of title, description, price, and link.',
            criteria: [
              'Vague or suspicious description with missing context.',
              'Basic description, low buyer detail.',
              'Solid listing with clear product details.',
              'High-trust luxury/verified listing with clear specs and provenance.',
            ],
          },
        },
      });

      if (!result.answers) {
        res.status(400).json({
          error: 'Anúncio bloqueado pela verificação de segurança.',
          promptFeedback: result.prompt_feedback ?? null,
        });
        return;
      }

      const safety = result.answers.is_safe_and_legitimate;
      const categoryAns = result.answers.category;
      const confidenceAns = result.answers.listing_confidence;

      const safetyProb = safety?.type === 'noul' ? safety.noul : 0.5;
      const chosenCategory = categoryAns?.type === 'choice' ? categoryAns.choice : 'outros';
      const categoryConfidence = categoryAns?.type === 'choice' ? categoryAns.confidence : 0.5;
      const scoreRaw = confidenceAns?.type === 'score' ? confidenceAns.score / 3 : 0.7;
      const trustScore = Math.max(
        10,
        Math.min(99, Math.round(scoreRaw * 100 * 0.65 + safetyProb * 100 * 0.35))
      );

      res.json({
        approved: safetyProb >= 0.55,
        safetyProbability: safetyProb,
        category: chosenCategory,
        categoryConfidence,
        trustScore,
      });
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Erro ao avaliar anúncio no Gemini Decision 1.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TudoLouco server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
