import { createHash, randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { idSchema } from './validation.js';

const maxBytes = 3 * 1024 * 1024;
const stored = /^\/uploads\/([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}\.(?:jpg|png|webp))$/i;
const upload = multer({
  storage: multer.memoryStorage(), preservePath: true,
  limits: { fileSize: maxBytes + 1, files: 1, fields: 0, parts: 2 },
  fileFilter: (_req, file, cb) => cb(null,
    /^image\/(jpeg|png|webp)$/.test(file.mimetype) &&
    !/[\\/:\x00-\x1f]/.test(file.originalname) && !file.originalname.includes('..'))
}).single('photo');

export function avatarReference(user) {
  if (!stored.test(user.avatar)) return null;
  const version = createHash('sha256').update(user.avatar).digest('hex').slice(0,16);
  return '/profile-photos/' + user.id + '?v=' + version;
}

// Gate the decoder by signature, then decode the pixels. No original metadata,
// trailing bytes, active formats or caller-controlled response MIME types.
async function sanitized(bytes, mime) {
  const format = bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) ? 'png'
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? 'jpeg'
    : bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP' ? 'webp' : null;
  if (!format || (mime && mime !== 'image/' + format) || bytes.length > maxBytes) return null;
  try {
    const image = sharp(bytes, { limitInputPixels: 64_000_000, failOn: 'warning' });
    const meta = await image.metadata();
    if (meta.format !== format || !meta.width || !meta.height) return null;
    const data = await image.rotate().resize(1024,1024,{fit:'inside',withoutEnlargement:true}).webp().toBuffer();
    return data.length <= maxBytes ? data : null;
  } catch { return null; }
}

export function registerPhotos(app, prisma, {uploadsDir, authenticate, allow, asyncRoute, safeUser}) {
  const route = '/api/student/profile/photo';
  const guards = [authenticate, allow('STUDENT')];
  const invalid = res => res.status(400).json({message:'Choose a valid JPG, PNG or WebP image up to 3 MB and 64 megapixels.'});
  const missing = res => res.status(404).json({message:'Photo unavailable.'});
  app.use('/uploads', (_req,res) => res.status(404).end());
  app.get('/api/profile-photos/:id', authenticate, asyncRoute(async (req,res) => {
    const id = idSchema.parse(req.params.id);
    if (id !== req.user.id && req.user.role !== 'ADMIN') return missing(res);
    const owner = id === req.user.id ? req.user : await prisma.user.findFirst({
      where:{id,role:'STUDENT'}, select:{id:true,avatar:true}
    });
    const match = stored.exec(owner?.avatar);
    if (!match || (req.query.v !== undefined && avatarReference(owner) !== '/profile-photos/'+id+'?v='+req.query.v)) return missing(res);
    const file = path.join(uploadsDir,match[1]);
    const stat = await fs.lstat(file).catch(() => null);
    if (!stat?.isFile() || stat.size > maxBytes || stat.nlink !== 1) return missing(res);
    const bytes = await fs.readFile(file).catch(() => null);
    const clean = bytes && await sanitized(bytes);
    if (!clean) return missing(res);
    res.set({'Content-Type':'image/webp','Content-Disposition':'inline; filename="profile.webp"',
      'Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; sandbox"}).send(clean);
  }));

  async function save(req,res,avatar) {
    const user = await prisma.user.update({
      where:{id:req.user.id,role:'STUDENT',status:'ACTIVE',avatar:req.user.avatar},
      data:{avatar}, include:{studentProfile:true}
    });
    res.json({user:safeUser(user),message:'Profile picture updated.'});
  }
  app.post(route, ...guards, (req,res,next) => upload(req,res,err => err ? invalid(res) : next()),
    asyncRoute(async (req,res) => {
      const clean = req.file && await sanitized(req.file.buffer, req.file.mimetype);
      if (!clean) return invalid(res);
      const filename = randomUUID()+'.webp';
      const file = path.join(uploadsDir,filename);
      await fs.writeFile(file,clean,{flag:'wx',mode:0o600});
      await save(req,res,'/uploads/'+filename);
    }));
  // Detach the current reference. Never delete a legacy file or a shared path.
  app.delete(route, ...guards, asyncRoute((req,res) => save(req,res,null)));
}
