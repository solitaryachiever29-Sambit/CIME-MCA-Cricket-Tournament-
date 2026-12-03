import http from 'http';
import path from 'path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import { WebSocket, WebSocketServer } from 'ws';
import {
  requireAdmin,
  requireAuth,
  requireOperator,
} from './src/middleware/auth.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  AuctionError,
  closeBidding,
  confirmSold,
  deletePlayer,
  getAdminUsersAndLogs,
  getPublicSnapshot,
  markUnsold,
  pauseBidding,
  placeBid,
  queueAvailablePlayers,
  registerPlayers,
  requeueUnsoldPlayer,
  resumeBidding,
  startBidding,
  updateAuctionRules,
  updatePlayer,
  updateTeamDetails,
  updateUserRole,
} from './src/server/auctionService.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

app.use(express.json({ limit: '2mb' }));

const clients = new Set<WebSocket>();

wss.on('connection', async (ws) => {
  clients.add(ws);

  try {
    const snapshot = await getPublicSnapshot();
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'STATE_SYNC',
          event: 'INIT',
          snapshot,
        })
      );
    }
  } catch (error) {
    console.error('WebSocket initial sync error:', error);
  }

  ws.on('close', () => {
    clients.delete(ws);
  });

  ws.on('error', () => {
    clients.delete(ws);
  });
});

async function broadcastSnapshot(eventName: string) {
  try {
    const snapshot = await getPublicSnapshot();
    const payload = JSON.stringify({
      type: 'STATE_SYNC',
      event: eventName,
      snapshot,
    });
    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
    return snapshot;
  } catch (error) {
    console.error('Failed to broadcast snapshot:', error);
    return null;
  }
}

// Public read endpoints
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ccl-auction' });
});

app.get('/api/state', async (_req, res, next) => {
  try {
    const snapshot = await getPublicSnapshot();
    res.json(snapshot);
  } catch (error) {
    next(error);
  }
});

// Authenticated profile endpoint
app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.authUser });
});

// Admin & Operator mutations
app.post(
  '/api/players',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res, next) => {
    try {
      const entries = Array.isArray(req.body?.players)
        ? req.body.players
        : [req.body];
      const created = await registerPlayers(entries, req.authUser!);
      const snapshot = await broadcastSnapshot('PLAYER_REGISTERED');
      res.status(201).json({ created, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.patch(
  '/api/players/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res, next) => {
    try {
      const playerId = Number(req.params.id);
      if (!Number.isInteger(playerId) || playerId <= 0) {
        throw new AuctionError('Invalid player ID');
      }
      const updated = await updatePlayer(playerId, req.body ?? {}, req.authUser!);
      const snapshot = await broadcastSnapshot('PLAYER_UPDATED');
      res.json({ player: updated, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.delete(
  '/api/players/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res, next) => {
    try {
      const playerId = Number(req.params.id);
      if (!Number.isInteger(playerId) || playerId <= 0) {
        throw new AuctionError('Invalid player ID');
      }
      await deletePlayer(playerId, req.authUser!);
      const snapshot = await broadcastSnapshot('PLAYER_DELETED');
      res.json({ ok: true, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.post(
  '/api/players/queue',
  requireAuth,
  requireOperator,
  async (req: AuthRequest, res, next) => {
    try {
      const ids = Array.isArray(req.body?.playerIds)
        ? req.body.playerIds.map(Number).filter(Number.isInteger)
        : null;
      const result = await queueAvailablePlayers(ids, req.authUser!);
      const snapshot = await broadcastSnapshot('PLAYERS_QUEUED');
      res.json({ ...result, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.post(
  '/api/players/:id/requeue',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res, next) => {
    try {
      const playerId = Number(req.params.id);
      if (!Number.isInteger(playerId) || playerId <= 0) {
        throw new AuctionError('Invalid player ID');
      }
      await requeueUnsoldPlayer(playerId, req.authUser!);
      const snapshot = await broadcastSnapshot('PLAYER_REQUEUED');
      res.json({ ok: true, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.put(
  '/api/settings',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res, next) => {
    try {
      await updateAuctionRules(req.body ?? {}, req.authUser!);
      const snapshot = await broadcastSnapshot('RULES_UPDATED');
      res.json({ ok: true, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.patch(
  '/api/teams/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res, next) => {
    try {
      const teamId = Number(req.params.id);
      if (!Number.isInteger(teamId) || teamId <= 0) {
        throw new AuctionError('Invalid team ID');
      }
      const team = await updateTeamDetails(teamId, req.body ?? {}, req.authUser!);
      const snapshot = await broadcastSnapshot('TEAM_UPDATED');
      res.json({ team, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

// Live Auction Room Operator Controls
app.post(
  '/api/auction/start',
  requireAuth,
  requireOperator,
  async (req: AuthRequest, res, next) => {
    try {
      const playerId = Number(req.body?.playerId);
      if (!Number.isInteger(playerId) || playerId <= 0) {
        throw new AuctionError('Select a valid player to start bidding');
      }
      await startBidding(playerId, req.authUser!);
      const snapshot = await broadcastSnapshot('BIDDING_STARTED');
      res.json({ ok: true, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.post(
  '/api/auction/pause',
  requireAuth,
  requireOperator,
  async (req: AuthRequest, res, next) => {
    try {
      await pauseBidding(req.authUser!);
      const snapshot = await broadcastSnapshot('BIDDING_PAUSED');
      res.json({ ok: true, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.post(
  '/api/auction/resume',
  requireAuth,
  requireOperator,
  async (req: AuthRequest, res, next) => {
    try {
      await resumeBidding(req.authUser!);
      const snapshot = await broadcastSnapshot('BIDDING_RESUMED');
      res.json({ ok: true, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.post(
  '/api/auction/bid',
  requireAuth,
  requireOperator,
  async (req: AuthRequest, res, next) => {
    try {
      const auctionPlayerId = Number(req.body?.auctionPlayerId);
      const teamId = Number(req.body?.teamId);
      const amount =
        req.body?.amount !== undefined ? Number(req.body.amount) : undefined;
      if (!Number.isInteger(auctionPlayerId) || !Number.isInteger(teamId)) {
        throw new AuctionError('Valid auctionPlayerId and teamId are required');
      }
      const bid = await placeBid(
        { auctionPlayerId, teamId, amount },
        req.authUser!
      );
      const snapshot = await broadcastSnapshot('BID_PLACED');
      res.json({ bid, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.post(
  '/api/auction/close',
  requireAuth,
  requireOperator,
  async (req: AuthRequest, res, next) => {
    try {
      await closeBidding(req.authUser!);
      const snapshot = await broadcastSnapshot('BIDDING_CLOSED');
      res.json({ ok: true, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.post(
  '/api/auction/sold',
  requireAuth,
  requireOperator,
  async (req: AuthRequest, res, next) => {
    try {
      const auctionPlayerId = Number(req.body?.auctionPlayerId);
      if (!Number.isInteger(auctionPlayerId) || auctionPlayerId <= 0) {
        throw new AuctionError('Valid auctionPlayerId is required');
      }
      const result = await confirmSold(auctionPlayerId, req.authUser!);
      const snapshot = await broadcastSnapshot('PLAYER_SOLD');
      res.json({ result, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

app.post(
  '/api/auction/unsold',
  requireAuth,
  requireOperator,
  async (req: AuthRequest, res, next) => {
    try {
      const auctionPlayerId = Number(req.body?.auctionPlayerId);
      if (!Number.isInteger(auctionPlayerId) || auctionPlayerId <= 0) {
        throw new AuctionError('Valid auctionPlayerId is required');
      }
      const result = await markUnsold(auctionPlayerId, req.authUser!);
      const snapshot = await broadcastSnapshot('PLAYER_UNSOLD');
      res.json({ result, snapshot });
    } catch (error) {
      next(error);
    }
  }
);

// Admin Governance & Audit Logs
app.get(
  '/api/admin/governance',
  requireAuth,
  requireAdmin,
  async (_req: AuthRequest, res, next) => {
    try {
      const data = await getAdminUsersAndLogs();
      res.json(data);
    } catch (error) {
      next(error);
    }
  }
);

app.patch(
  '/api/admin/users/:id/role',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res, next) => {
    try {
      const userId = Number(req.params.id);
      if (!Number.isInteger(userId) || userId <= 0) {
        throw new AuctionError('Invalid user ID');
      }
      const role = req.body?.role;
      const updated = await updateUserRole(userId, role, req.authUser!);
      res.json({ user: updated });
    } catch (error) {
      next(error);
    }
  }
);

// Error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AuctionError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  console.error('Unhandled API error:', err);
  return res.status(500).json({ error: 'Internal server error' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CCL Auction server listening on port ${PORT}`);
  });
}

startServer();
