import { connectIsolation, readIsolation } from '../../scripts/phase4g-isolation.mjs';
import { issueSession } from '../../server/authSecurity.js';

// Legacy runners may only use a ready, private synthetic environment.
// Never sign a token with the normal site's secret or use its first user.
export async function fixtureDatabase(marker = process.env.EDUPATH_5C_ISOLATION) {
  if (!marker || process.env.EDUPATH_ISOLATED_PORTS !== 'true') {
    throw Error('A ready isolation marker and isolated ports are required.');
  }
  const config = readIsolation(marker);
  if (!config.ready || !config.jwtSecret || config.jwtSecret === process.env.JWT_SECRET ||
      !config.accounts?.length || config.accounts.some(a => !a.email?.endsWith('@example.invalid'))) {
    throw Error('Expected an isolated signing key and synthetic accounts.');
  }
  const db = await connectIsolation(config);
  try {
    if (await db.user.count({where:{NOT:{email:{endsWith:'@example.invalid'}}}})) {
      throw Error('Refusing mixed account data.');
    }
    return {db, fixtureKey:config.jwtSecret};
  } catch(error) {
    await db.$disconnect();
    throw error;
  }
}

// Resolve current fields, including updates visible only within the caller's
// transaction. The application still authenticates each HTTP request.
export async function fixtureSession(client, id, secret) {
  const [{name}] = await client.$queryRaw`SELECT DATABASE() AS name`;
  if (!/^edupath_(?:phase4g_[a-f0-9]{16}|b43_[a-f0-9]{32})$/.test(name)) {
    throw Error('Expected a synthetic test schema.');
  }
  const user = await client.user.findUniqueOrThrow({
    where:{id},
    select:{id:true,email:true,password:true,role:true,status:true,sessionVersion:true}
  });
  if (!user.email.endsWith('@example.invalid') || user.status !== 'ACTIVE' ||
      !['STUDENT','ADMIN'].includes(user.role) || !secret || secret === process.env.JWT_SECRET) {
    throw Error('Invalid synthetic session fixture.');
  }
  return issueSession(user,secret);
}
