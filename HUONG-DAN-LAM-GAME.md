# Hướng dẫn làm game cờ tỷ phú online

## 1. Game mẫu chơi thế nào (tóm tắt từ trang tham khảo)

**Bàn & người chơi:** 2–4 người (thiếu thì thêm máy). Chủ phòng chọn tiền khởi đầu, thời gian trận, chế độ: *Truyền thống*, *Thẻ bài* (chọn thẻ nâng cấp Bạc → Vàng → Kim Cương ở vòng 1/5/9), *2 đấu 2*.

**Lượt:** đổ 2 xúc xắc → đi → xử lý ô. Đôi thì đổ thêm, 3 đôi liền vào tù. Qua Xuất Phát +200 xu. Giới hạn 15 s đổ / 30 s chọn, hết giờ máy tự chọn; treo máy lâu bị tính phá sản.

**Đất:** 5 bậc công trình (nhà → … → khách sạn). Mỗi bậc tốn 60% giá đất. Khách sạn chỉ xây sau khi đã qua Xuất Phát. Có trọn nhóm màu thì tiền thuê ×2.

**Mua lại (điểm hay nhất):** trả tiền thuê xong được mua lại ô đó với giá ×2, tiền trả cho chủ cũ. Không mua lại khách sạn và bãi biển.

**Ô đặc biệt:** Nhà tù (ra bằng đôi / 50 xu / thẻ), Lễ hội (nhân tiền thuê 1 ô, chỉ 1 ô trên bàn), Sân bay (lượt sau bay tới ô tùy chọn), Thuế (min(10% tài sản, 20% tiền mặt)), Cơ hội / Khí vận (động đất, cháy nhà, cúp điện, bảo hiểm…), 4 Bãi biển (thuê theo số bãi đang có).

**Thắng:** trọn 3 nhóm màu, **hoặc** cả 4 bãi biển, **hoặc** người cuối còn trụ, **hoặc** giàu nhất khi hết giờ. → Trận ngắn, luôn có nhiều đường lật kèo.

**Hết tiền:** bán đất cho ngân hàng 75%. Bán hết vẫn thiếu thì phá sản, đất trở về vô chủ.

> Luật chơi (cơ chế) thì làm theo được. Nhưng **tên ô, hình ảnh, nhân vật, thẻ bài, chữ trong game phải tự làm**, đừng chép từ trang kia.

## 2. Công nghệ

| Phần | Chọn | Vì sao |
|---|---|---|
| Ngôn ngữ | TypeScript (client + server) | Luật viết 1 lần, dùng chung |
| Client | Vite + TS thuần, vẽ bàn bằng HTML/CSS hoặc PixiJS | 2D trước, 3D (Babylon.js như trang mẫu) để sau |
| Server | Node.js + Colyseus | Có sẵn phòng, đồng bộ state, reconnect |
| DB | PostgreSQL (Neon/Supabase free) | Tài khoản, lịch sử, xếp hạng |
| Host | Render / Railway | Trang mẫu cũng dùng Render |

## 3. Cấu trúc thư mục

```
shared/rules.ts     ← TOÀN BỘ luật: hàm thuần, không I/O, viết test ở đây
server/room.ts      ← nhận lệnh từ client, gọi rules, phát state mới
client/main.ts      ← vẽ state, gửi lệnh khi bấm nút
```

Nguyên tắc vàng: **server quyết định tất cả** (đổ xúc xắc, tính tiền). Client chỉ gửi *ý định* (`roll`, `buy`, `skip`…) và vẽ lại state nhận được.

## 4. Trái tim của game: state + action

Mọi thứ là 1 object `State`, mọi thao tác là 1 `Action`. Hàm `apply(state, action)` trả state mới. Làm vậy thì chơi offline, online, bot, replay đều dùng chung một hàm.

```ts
// shared/rules.ts
export type Tile =
  | { kind: 'start' | 'jail' | 'festival' | 'airport' | 'tax' | 'chance' }
  | { kind: 'land'; name: string; group: number; price: number }
  | { kind: 'beach'; name: string; price: number };

export interface Player { id: string; cash: number; pos: number; jail: number; out: boolean; laps: number }

export interface State {
  board: Tile[];
  players: Player[];
  turn: number;                    // index người đang đi
  owner: (number | null)[];        // chủ của từng ô
  level: number[];                 // bậc công trình 0..5
  doubles: number;                 // số lần đôi liên tiếp
  phase: 'roll' | 'decide' | 'over';
  pending?: { type: 'buy' | 'upgrade' | 'buyout'; tile: number; cost: number };
  log: string[];
}

export type Action =
  | { type: 'roll'; dice: [number, number] }   // server tự tạo dice, client không gửi
  | { type: 'accept' } | { type: 'skip' };

const PASS_START = 200;
const RENT = [0.1, 0.5, 1.5, 3, 4.5, 6];      // shortcut: hệ số tự đặt, cân bằng lại khi chơi thử

export function rent(s: State, i: number): number {
  const t = s.board[i];
  if (t.kind === 'beach') {
    const n = s.owner.filter((o, j) => o === s.owner[i] && s.board[j].kind === 'beach').length;
    return 25 * 2 ** (n - 1);
  }
  if (t.kind !== 'land') return 0;
  const fullGroup = s.board.every((b, j) => b.kind !== 'land' || b.group !== t.group || s.owner[j] === s.owner[i]);
  return Math.round(t.price * RENT[s.level[i]] * (fullGroup ? 2 : 1));
}

export function apply(s: State, a: Action): State {
  s = structuredClone(s);
  const p = s.players[s.turn];

  if (a.type === 'roll' && s.phase === 'roll') {
    const [d1, d2] = a.dice, isDouble = d1 === d2;
    s.doubles = isDouble ? s.doubles + 1 : 0;
    if (s.doubles === 3) { p.pos = s.board.findIndex(t => t.kind === 'jail'); p.jail = 3; return endTurn(s); }
    const next = p.pos + d1 + d2;
    if (next >= s.board.length) { p.cash += PASS_START; p.laps++; }
    p.pos = next % s.board.length;
    return land(s);
  }
  if (s.phase === 'decide' && s.pending) {
    const { type, tile, cost } = s.pending;
    if (a.type === 'accept' && p.cash >= cost) {
      p.cash -= cost;
      if (type === 'buyout') s.players[s.owner[tile]!].cash += cost;
      s.owner[tile] = s.turn;
      if (type === 'upgrade') s.level[tile]++;
    }
    s.pending = undefined;
    return endTurn(s);
  }
  return s; // lệnh sai lượt / sai phase → bỏ qua
}

function land(s: State): State {
  const i = s.players[s.turn].pos, t = s.board[i], p = s.players[s.turn], o = s.owner[i];
  if (t.kind === 'land' || t.kind === 'beach') {
    if (o === null) return ask(s, 'buy', i, t.price);
    if (o === s.turn && t.kind === 'land' && s.level[i] < 5) return ask(s, 'upgrade', i, Math.round(t.price * 0.6));
    if (o !== s.turn) {
      const r = rent(s, i);
      pay(s, s.turn, o, r);
      if (!p.out && t.kind === 'land' && s.level[i] < 5) return ask(s, 'buyout', i, 2 * t.price * (1 + 0.6 * s.level[i]));
    }
  }
  // TODO: tax, chance, festival, airport, jail
  return endTurn(s);
}

function ask(s: State, type: 'buy' | 'upgrade' | 'buyout', tile: number, cost: number): State {
  s.pending = { type, tile, cost }; s.phase = 'decide'; return s;
}

function pay(s: State, from: number, to: number, amount: number) {
  const p = s.players[from];
  // shortcut: chưa cho chọn ô để bán, phá sản luôn khi thiếu, thêm bước bán đất 75% sau
  if (p.cash < amount) {
    s.players[to].cash += p.cash; p.cash = 0; p.out = true;
    s.owner = s.owner.map(o => (o === from ? null : o));
    return;
  }
  p.cash -= amount; s.players[to].cash += amount;
}

function endTurn(s: State): State {
  const alive = s.players.filter(p => !p.out);
  if (alive.length === 1) { s.phase = 'over'; return s; }
  if (s.doubles === 0 || s.players[s.turn].out) {
    do s.turn = (s.turn + 1) % s.players.length; while (s.players[s.turn].out);
    s.doubles = 0;
  }
  s.phase = 'roll';
  return s;
}
```

Test luật **trước khi** vẽ gì (Vitest):

```ts
import { apply } from './rules';
test('qua Xuất Phát được 200', () => {
  const s = makeState(); s.players[0].pos = 38;           // bàn 40 ô
  const n = apply(s, { type: 'roll', dice: [1, 2] });
  expect(n.players[0].cash).toBe(s.players[0].cash + 200);
});
```

## 5. Server (Colyseus): chỉ là lớp vỏ mỏng

```ts
// server/room.ts
import { Room, Client } from 'colyseus';
import { apply, State } from '../shared/rules';

export class GameRoom extends Room {
  state!: any; game!: State;
  onCreate() {
    this.onMessage('roll', c => this.act(c, { type: 'roll', dice: [d6(), d6()] })); // xúc xắc sinh ở SERVER
    this.onMessage('accept', c => this.act(c, { type: 'accept' }));
    this.onMessage('skip', c => this.act(c, { type: 'skip' }));
  }
  act(c: Client, a: any) {
    if (this.game.players[this.game.turn].id !== c.sessionId) return; // không phải lượt → bỏ
    this.game = apply(this.game, a);
    this.broadcast('state', this.game);
  }
}
const d6 = () => 1 + Math.floor(Math.random() * 6);
```

Hẹn giờ 15 s / 30 s: `this.clock.setTimeout(...)` gọi `apply` với `skip` / `roll` thay người chơi.

## 6. Client

1. Bàn cờ: CSS grid 11×11, 40 ô nằm ở viền (giữa để xúc xắc + log).
2. Quân cờ: `div` tuyệt đối, `transition: transform .2s`, nhảy từng ô một cho có cảm giác.
3. Nhận `state`, vẽ lại toàn bộ (40 ô, chưa cần tối ưu).
4. `phase === 'decide'` và đúng lượt mình → hiện hộp "Mua / Bỏ qua".

## 7. Lộ trình

| Tuần | Làm | Xong khi |
|---|---|---|
| 1 | `rules.ts` + test, bàn cờ chơi 1 máy (chuyền tay) | 2 người chơi hết 1 trận |
| 2 | Tù, thuế, lễ hội, sân bay, thẻ, bán đất 75%, 4 điều kiện thắng | Đủ luật mục 1 |
| 3 | Colyseus: tạo phòng, mã phòng, hẹn giờ, reconnect | 4 máy chơi chung được |
| 4 | Đăng nhập, bot đơn giản (mua nếu đủ tiền dư > 300), xếp hạng | Deploy lên Render |
| 5+ | Âm thanh, animation, chế độ thẻ bài, 2v2, 3D | — |

## 8. Lỗi hay gặp

- Để client tự đổ xúc xắc → bị hack. Luôn sinh ở server.
- Sửa state trực tiếp ở nhiều nơi → lệch giữa các máy. Chỉ đổi qua `apply`.
- Làm 3D / skin / cửa hàng trước khi luật chạy đúng → bỏ dở giữa chừng.
- Không cân bằng tiền → chơi thử 10 trận với bot, chỉnh `RENT` và giá đất.
