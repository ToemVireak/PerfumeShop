import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  claimInitialAdmin,
  createProduct,
  deleteProduct,
  getAdminCount,
  getDashboardStats,
  getProductById,
  getProductImageById,
  getShopSettings,
  isAdminEmailEnv,
  listPublicProducts,
  saveProductImage,
  updateProduct,
  updateProductAvailability,
  updateShopSettings,
} from './src/db/queries.ts';
import {
  imageUploadSchema,
  MAX_IMAGE_BYTES,
  productAvailabilitySchema,
  productInputSchema,
  settingsInputSchema,
} from './src/lib/validation.ts';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const smallJsonParser = express.json({ limit: '256kb' });
const uploadJsonParser = express.json({ limit: '7mb' });

function parsePositiveId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}

function hasValidImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function formatZodError(error: { issues: ReadonlyArray<{ message: string }> }): string {
  return error.issues[0]?.message ?? 'Please check the entered details and try again.';
}

// Public catalog & settings endpoints
app.get('/api/products', async (req: Request, res: Response) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 40) : undefined;
    const rows = await listPublicProducts(search, category);
    res.json({ products: rows });
  } catch (error) {
    console.error('GET /api/products error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to load perfumes.' });
  }
});

app.get('/api/products/:id', async (req: Request, res: Response) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const product = await getProductById(id);
    if (!product) {
      res.status(404).json({ error: 'Perfume not found.' });
      return;
    }
    res.json({ product });
  } catch (error) {
    console.error('GET /api/products/:id error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to load perfume details.' });
  }
});

app.get('/api/settings', async (_req: Request, res: Response) => {
  try {
    const settings = await getShopSettings();
    res.json({ settings });
  } catch (error) {
    console.error('GET /api/settings error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to load shop settings.' });
  }
});

app.get('/api/images/:id', async (req: Request, res: Response) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid image ID.' });
      return;
    }
    const image = await getProductImageById(id);
    if (!image) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    const allowedMime = image.mimeType === 'image/jpeg' || image.mimeType === 'image/png' || image.mimeType === 'image/webp'
      ? image.mimeType
      : 'application/octet-stream';
    const bytes = Buffer.from(image.dataBase64, 'base64');
    res.setHeader('Content-Type', allowedMime);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Disposition', 'inline');
    res.send(bytes);
  } catch (error) {
    console.error('GET /api/images/:id error:', error);
    res.status(500).json({ error: 'Unable to load image.' });
  }
});

// Authenticated user session & initial admin claim
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = req.dbUser!;
    const envAdminConfigured = Boolean(process.env['ADMIN_EMAIL']?.trim());
    const adminCount = await getAdminCount();
    const isAdmin = dbUser.role === 'admin' || isAdminEmailEnv(dbUser.email);
    res.json({
      user: {
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        role: isAdmin ? 'admin' : 'viewer',
        isAdmin,
      },
      canClaimAdmin: !isAdmin && !envAdminConfigured && adminCount === 0,
    });
  } catch (error) {
    console.error('GET /api/auth/me error:', error);
    res.status(500).json({ error: 'Unable to verify account status.' });
  }
});

app.post('/api/auth/claim-admin', smallJsonParser, requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await claimInitialAdmin(req.user!.uid);
    if (!result.claimed) {
      res.status(403).json({
        error: 'An owner account is already configured for this shop.',
      });
      return;
    }
    res.json({
      user: {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
        role: 'admin',
        isAdmin: true,
      },
    });
  } catch (error) {
    console.error('POST /api/auth/claim-admin error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to claim admin role.' });
  }
});

// Admin-only dashboard, product management, image uploads, and settings
app.get('/api/admin/stats', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const stats = await getDashboardStats();
    res.json(stats);
  } catch (error) {
    console.error('GET /api/admin/stats error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to load dashboard stats.' });
  }
});

app.post('/api/uploads', uploadJsonParser, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = imageUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const { filename, mimeType, dataBase64 } = parsed.data;
    const cleanedBase64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanedBase64, 'base64');

    if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
      res.status(400).json({ error: 'Image must be smaller than 4 MB.' });
      return;
    }

    if (!hasValidImageMagicBytes(buffer, mimeType)) {
      res.status(400).json({ error: 'File contents do not match a valid JPG, PNG, or WebP image.' });
      return;
    }

    const safeFilename = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'perfume.jpg';
    const saved = await saveProductImage({
      filename: safeFilename,
      mimeType,
      sizeBytes: buffer.length,
      dataBase64: buffer.toString('base64'),
      uploadedByUid: req.user!.uid,
    });

    res.status(201).json({
      id: saved.id,
      url: `/api/images/${saved.id}`,
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
    });
  } catch (error) {
    console.error('POST /api/uploads error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to upload image.' });
  }
});

app.post('/api/products', smallJsonParser, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = productInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const product = await createProduct(parsed.data);
    res.status(201).json({ product });
  } catch (error) {
    console.error('POST /api/products error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to create perfume.' });
  }
});

app.put('/api/products/:id', smallJsonParser, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const parsed = productInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const product = await updateProduct(id, parsed.data);
    if (!product) {
      res.status(404).json({ error: 'Perfume not found.' });
      return;
    }
    res.json({ product });
  } catch (error) {
    console.error('PUT /api/products/:id error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to update perfume.' });
  }
});

app.patch('/api/products/:id/availability', smallJsonParser, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const parsed = productAvailabilitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const product = await updateProductAvailability(id, parsed.data.isAvailable);
    if (!product) {
      res.status(404).json({ error: 'Perfume not found.' });
      return;
    }
    res.json({ product });
  } catch (error) {
    console.error('PATCH /api/products/:id/availability error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to update availability.' });
  }
});

app.delete('/api/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const deleted = await deleteProduct(id);
    if (!deleted) {
      res.status(404).json({ error: 'Perfume not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (error) {
    console.error('DELETE /api/products/:id error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to delete perfume.' });
  }
});

app.put('/api/settings', smallJsonParser, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = settingsInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const settings = await updateShopSettings(parsed.data);
    res.json({ settings });
  } catch (error) {
    console.error('PUT /api/settings error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to update shop settings.' });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const srcAssetsDir = path.resolve(distDir, 'src/assets');
    if (fs.existsSync(srcAssetsDir)) {
      app.use('/src/assets', express.static(srcAssetsDir, { maxAge: '7d' }));
    }
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Perfume Shop server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
