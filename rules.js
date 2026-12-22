// Luật cờ tỷ phú: hàm thuần, không đụng tới giao diện.
// Dùng chung cho trình duyệt, cho test bằng Node, và sau này cho server.
const Rules = (() => {
  const START_BONUS = 300, JAIL_FINE = 200, FLY_COST = 25, FEST_COST = 50, UPGRADE = 0.6, SELL = 0.75, MAX_LV = 4, JAIL_TURNS = 3;
  const RENT = [0.15, 0.5, 1.1, 2, 3.2];             // hệ số tiền thuê theo bậc 0..4
  const LEVELS = ['Đất trống', 'Nhà nhỏ', 'Nhà lầu', 'Biệt thự', 'Khách sạn'];

  const L = (name, group, price) => ({ kind: 'land', name, group, price });
  const B = (name, price) => ({ kind: 'beach', name, price });
  const C = (name = 'Cơ hội') => ({ kind: 'chance', name });
  // Đúng thứ tự ô trên ảnh mẫu assets/scene.webp (bàn 32 ô): bắt đầu từ Bắt đầu (góc dưới), đi lên mép trái tới Đảo hoang,
  // rồi lên Đấu trường lễ hội (góc trên), xuống Sân bay (góc phải), về lại Bắt đầu. Giá lấy đúng số in trên ảnh (K = xu);
  // nhóm màu theo dải màu in trên ô. Khu nghỉ dưỡng không in giá nên game tự đặt 400.
  // shortcut: ô Sự kiện rút chung bộ thẻ với Cơ hội; tách bộ thẻ riêng khi cần
  const BOARD = [
    { kind: 'start', name: 'Bắt đầu' }, L('Cà Mau', 0, 8), L('Cần Thơ', 0, 25), L('Bến Tre', 0, 40), B('Phú Quốc', 120), L('Vũng Tàu', 1, 75), L('TP. Hồ Chí Minh', 1, 160), C(),
    { kind: 'jail', name: 'Đảo hoang' }, B('Nha Trang', 180), L('Đà Lạt', 2, 210), L('Buôn Ma Thuột', 2, 135), C(), L('Hội An', 3, 250), L('Huế', 3, 290), L('Đà Nẵng', 3, 320),
    { kind: 'festival', name: 'Đấu trường' }, L('Hạ Long', 4, 450), L('Sa Pa', 4, 360), L('Ninh Bình', 4, 390), C(), L('Hải Phòng', 5, 410), L('Hà Nội', 5, 520), { kind: 'tax', name: 'Thuế' },
    { kind: 'airport', name: 'Sân bay' }, L('Vịnh Hạ Long', 6, 350), B('Mũi Né', 220), B('Sầm Sơn', 180), C(), C('Sự kiện'), { kind: 'tax', name: 'Thuế' }, L('Khu nghỉ dưỡng', 6, 400),
  ];
  const JAIL = BOARD.findIndex(t => t.kind === 'jail');

  const CARDS = [
    { text: 'Trúng xổ số: +150 xu', run: (s, p) => { p.cash += 150; } },
    { text: 'Sửa xe máy: −100 xu', run: s => pay(s, s.turn, null, 100) },
    { text: 'Về ô Bắt đầu', run: (s, p) => moveTo(s, p, 0) },
    { text: 'Vượt đèn đỏ: vào tù', run: (s, p) => goJail(s, p) },
    { text: 'Sinh nhật: mỗi người tặng bạn 50 xu', run: s => s.players.forEach((q, k) => { if (k !== s.turn && !q.out) pay(s, k, s.turn, 50); }) },
    { text: 'Động đất: công trình cao nhất của đối thủ mất 1 bậc', run: s => {
      const js = s.owner.map((o, j) => j).filter(j => s.owner[j] !== null && s.owner[j] !== s.turn && s.level[j] > 0 && s.level[j] < MAX_LV);
      if (!js.length) return log(s, 'Không có công trình nào bị ảnh hưởng');
      const j = js.reduce((a, b) => (s.level[b] > s.level[a] ? b : a));
      s.level[j]--; log(s, `${s.board[j].name} xuống còn ${LEVELS[s.level[j]]}`);
    } },
    { text: 'Thẻ ra tù miễn phí (giữ lại dùng sau)', run: (s, p) => { p.jailCard = true; } },
  ];

  function newGame(names, cash = 1500) {
    return {
      board: BOARD,
      players: names.map(name => ({ name, cash, pos: 0, jail: 0, out: false, laps: 0, fly: false, jailCard: false })),
      turn: 0, owner: BOARD.map(() => null), level: BOARD.map(() => 0), festival: null, fest10: 0,
      doubles: 0, phase: 'roll', pending: null, dice: null, card: null, winner: null, why: '', log: ['Ván mới bắt đầu'],
    };
  }

  const log = (s, m) => { s.log.push(m); if (s.log.length > 60) s.log.shift(); };
  const upCost = t => Math.round(t.price * UPGRADE);
  const value = (s, i) => s.board[i].price + s.level[i] * upCost(s.board[i]);
  const worth = (s, k) => s.players[k].cash + s.owner.reduce((sum, o, i) => sum + (o === k ? value(s, i) : 0), 0);
  const fullGroup = (s, g, k) => s.board.every((b, j) => b.kind !== 'land' || b.group !== g || s.owner[j] === k);
  const canUpgrade = (s, p, i) => s.level[i] < MAX_LV && (s.level[i] + 1 < MAX_LV || p.laps > 0); // khách sạn: phải qua Bắt đầu 1 lần

  // Các mức xây được chọn ngay lúc dừng ở ô, kèm tổng tiền. Đất trống: từ đất tới Biệt thự.
  // Đất của mình: lên thẳng mức nào cũng được tới Biệt thự; đang là Biệt thự thì mới lên Khách sạn.
  function builds(s, i) {
    const t = s.board[i], empty = s.owner[i] === null, lv = s.level[i];
    if (t.kind !== 'land') return [{ level: 0, cost: t.price }];
    const from = empty ? 0 : lv + 1, to = !empty && lv === MAX_LV - 1 ? MAX_LV : MAX_LV - 1;
    return Array.from({ length: to - from + 1 }, (_, n) => ({ level: from + n, cost: (empty ? t.price : 0) + (from + n - lv) * upCost(t) }));
  }

  function rent(s, i) {
    const t = s.board[i], o = s.owner[i];
    if (o === null) return 0;
    let r;
    if (t.kind === 'beach') r = 50 * 2 ** (s.board.filter((b, j) => b.kind === 'beach' && s.owner[j] === o).length - 1);
    else {
      r = Math.round(t.price * RENT[s.level[i]]);
      if (fullGroup(s, t.group, o)) r *= 2;
    }
    if (s.festival === i) r = Math.round(r * s.fest10 / 10);
    return r;
  }

  function apply(s0, a, rnd = Math.random) {
    if (s0.phase === 'over') return s0;
    const s = structuredClone(s0), p = s.players[s.turn];
    s.card = null;
    switch (a.type) {
      case 'roll':
        if (s.phase !== 'roll') return s0;
        return roll(s, p, a.dice, rnd);
      case 'payJail':
        if (s.phase !== 'roll' || !p.jail || p.cash < JAIL_FINE) return s0;
        p.cash -= JAIL_FINE; p.jail = 0; log(s, `${p.name} nộp ${JAIL_FINE} xu ra tù, được đổ xúc xắc`);
        return s;
      case 'useCard':
        if (s.phase !== 'roll' || !p.jail || !p.jailCard) return s0;
        p.jailCard = false; p.jail = 0; log(s, `${p.name} dùng thẻ ra tù, được đổ xúc xắc`);
        return s;
      case 'fly':
        if (s.phase !== 'roll' || !canFly(s, p, a.tile)) return s0;
        p.fly = false; s.doubles = 0; p.cash -= FLY_COST; log(s, `${p.name} trả ${FLY_COST} xu bay tới ${s.board[a.tile].name}`);
        moveTo(s, p, a.tile);
        return land(s, rnd);
      case 'accept': case 'skip': {
        if (s.phase !== 'decide') return s0;
        const { type, tile } = s.pending, t = s.board[tile];
        if (a.type === 'skip') { log(s, `${p.name} bỏ qua`); return endTurn(s); }
        // không ghi mức thì lấy mức thấp nhất
        const pick = type === 'buyout' ? s.pending : builds(s, tile).find((b, n) => (a.level === undefined ? n === 0 : b.level === a.level));
        if (!pick || p.cash < pick.cost) return s0;
        const { cost } = pick;
        p.cash -= cost;
        if (type === 'buyout') {
          s.players[s.owner[tile]].cash += cost;
          if (s.festival === tile) { s.festival = null; s.fest10 = 0; }
          log(s, `${p.name} mua lại ${t.name} của ${s.players[s.owner[tile]].name} (−${cost})`);
          s.owner[tile] = s.turn;
          return canUpgrade(s, p, tile) ? ask(s, 'upgrade', tile, builds(s, tile)[0].cost) : endTurn(s); // mua lại xong được xây tiếp luôn
        }
        log(s, type === 'upgrade' ? `${p.name} xây ${t.name} lên ${LEVELS[pick.level]} (−${cost})`
          : `${p.name} mua ${t.name}${pick.level ? ` và xây ${LEVELS[pick.level]}` : ''} (−${cost})`);
        s.owner[tile] = s.turn; s.level[tile] = pick.level;
        return endTurn(s);
      }
      case 'pick':
        if (s.phase !== 'pick') return s0;
        if (a.tile !== null) {
          if (!canFest(s, a.tile) || p.cash < FEST_COST) return s0;
          p.cash -= FEST_COST;
          // mở lại đúng ô đang có lễ hội thì hệ số +0.2; ô khác thì lễ hội chuyển sang, bắt đầu lại ×1.8
          s.fest10 = s.festival === a.tile ? s.fest10 + 2 : 18;
          s.festival = a.tile;
          log(s, `${p.name} trả ${FEST_COST} xu mở lễ hội ở ${s.board[a.tile].name}: tiền thuê ×${festX(s)}`);
        } else log(s, `${p.name} không mở lễ hội`);
        return endTurn(s);
    }
    return s0;
  }

  function roll(s, p, [d1, d2], rnd) {
    s.dice = [d1, d2];
    const dbl = d1 === d2;
    log(s, `${p.name} đổ ${d1} + ${d2}`);
    if (p.jail) {
      s.doubles = 0;                                   // ra tù bằng đôi thì không được đổ thêm
      if (dbl) log(s, `${p.name} đổ đôi, ra tù`);
      else if (--p.jail > 0) { log(s, `${p.name} ở lại tù`); return endTurn(s); }
      else log(s, `${p.name} hết hạn giam`);
      p.jail = 0;
      moveTo(s, p, (p.pos + d1 + d2) % s.board.length);
      return land(s, rnd);
    }
    p.fly = false;                                     // chọn đổ thay vì bay
    s.doubles = dbl ? s.doubles + 1 : 0;
    if (s.doubles === 3) { log(s, `${p.name} đổ đôi 3 lần liền`); goJail(s, p); return endTurn(s); }
    moveTo(s, p, (p.pos + d1 + d2) % s.board.length);
    return land(s, rnd);
  }

  function moveTo(s, p, to) {
    if (to < p.pos) { p.cash += START_BONUS; p.laps++; log(s, `${p.name} qua Bắt đầu +${START_BONUS}`); }
    p.pos = to;
  }

  // thẻ ra tù không tự dùng: tới lượt người chơi chọn đổ đôi, dùng thẻ hoặc nộp tiền
  function goJail(s, p) {
    s.doubles = 0; p.pos = JAIL; p.fly = false;
    p.jail = JAIL_TURNS; log(s, `${p.name} bị giam ở ${s.board[JAIL].name}`);
  }
  // bay: phải đủ tiền, chỉ tới đất trống (chưa ai mua)
  const canFly = (s, p, i) => p.fly && p.cash >= FLY_COST && !!s.board[i] && ['land', 'beach'].includes(s.board[i].kind) && s.owner[i] === null;
  const canFest = (s, i) => s.owner[i] === s.turn && ['land', 'beach'].includes(s.board[i].kind);
  const festX = s => (s.fest10 / 10).toFixed(1);

  const ask = (s, type, tile, cost) => { s.phase = 'decide'; s.pending = { type, tile, cost }; return s; };

  function land(s, rnd) {
    const p = s.players[s.turn], i = p.pos, t = s.board[i], o = s.owner[i];
    switch (t.kind) {
      case 'land': case 'beach': {
        if (o === null) return ask(s, 'buy', i, t.price);
        if (o === s.turn) {
          if (t.kind === 'land' && canUpgrade(s, p, i)) return ask(s, 'upgrade', i, upCost(t));
          break;
        }
        const r = rent(s, i);
        log(s, `${p.name} trả ${s.players[o].name} ${r} xu tiền thuê ${t.name}`);
        pay(s, s.turn, o, r);
        // không mua lại được bãi biển và khách sạn
        if (!p.out && t.kind === 'land' && s.level[i] < MAX_LV) return ask(s, 'buyout', i, 2 * value(s, i));
        break;
      }
      case 'jail': goJail(s, p); break;
      case 'tax': {
        const tax = Math.round(Math.min(0.1 * worth(s, s.turn), 0.2 * p.cash));
        log(s, `${p.name} đóng thuế ${tax} xu`); pay(s, s.turn, null, tax); break;
      }
      case 'festival':
        if (!s.board.some((b, j) => canFest(s, j))) log(s, `${p.name} chưa có đất để mở lễ hội`);
        else if (p.cash < FEST_COST) log(s, `${p.name} không đủ ${FEST_COST} xu mở lễ hội`);
        else { s.phase = 'pick'; s.pending = { type: 'festival', cost: FEST_COST }; return s; }
        break;
      case 'airport': p.fly = true; log(s, `${p.name} lượt sau được trả ${FLY_COST} xu bay tới đất trống`); break;
      case 'chance': {
        const c = CARDS[Math.floor(rnd() * CARDS.length)];
        s.card = c.text; log(s, `${p.name} rút thẻ: ${c.text}`); c.run(s, p); break;
      }
    }
    return endTurn(s);
  }

  // Bên trả thiếu tiền thì bán đất cho ngân hàng 75%, bán hết vẫn thiếu thì phá sản.
  function pay(s, from, to, amt) {
    const p = s.players[from];
    raise(s, from, amt);
    const paid = Math.min(p.cash, amt);
    p.cash -= paid;
    if (to !== null) s.players[to].cash += paid;
    if (paid < amt) {
      p.out = true; p.cash = 0; p.jail = 0;
      if (s.festival !== null && s.owner[s.festival] === from) { s.festival = null; s.fest10 = 0; }
      s.owner = s.owner.map(o => (o === from ? null : o));
      log(s, `${p.name} phá sản`);
    }
  }

  // shortcut: tự bán ô rẻ nhất trước, người chơi không được chọn; làm màn chọn ô khi lên bản online
  function raise(s, k, amt) {
    const p = s.players[k];
    while (p.cash < amt) {
      const mine = s.owner.map((o, j) => (o === k ? j : -1)).filter(j => j >= 0);
      if (!mine.length) return;
      const j = mine.reduce((a, b) => (value(s, b) < value(s, a) ? b : a));
      const got = Math.floor(value(s, j) * SELL);
      p.cash += got; s.owner[j] = null; s.level[j] = 0;
      if (s.festival === j) { s.festival = null; s.fest10 = 0; }
      log(s, `${p.name} bán ${s.board[j].name} cho ngân hàng +${got}`);
    }
  }

  function endTurn(s) {
    s.phase = 'roll'; s.pending = null;
    if (checkWin(s)) return s;
    const p = s.players[s.turn];
    if (s.doubles > 0 && !p.out && !p.jail) log(s, `${p.name} đổ đôi, được đổ tiếp`);
    else {
      s.doubles = 0;
      do s.turn = (s.turn + 1) % s.players.length; while (s.players[s.turn].out);
    }
    return s;
  }

  function checkWin(s) {
    const alive = s.players.map((p, k) => k).filter(k => !s.players[k].out);
    let w = null, why = '';
    if (alive.length === 1) { w = alive[0]; why = 'là người cuối cùng chưa phá sản'; }
    else for (const k of alive) {
      const groups = new Set(s.board.filter(b => b.kind === 'land' && fullGroup(s, b.group, k)).map(b => b.group)).size;
      const beaches = s.board.filter((b, j) => b.kind === 'beach' && s.owner[j] === k).length;
      if (groups >= 3) { w = k; why = 'sở hữu trọn 3 nhóm màu'; break; }
      if (beaches === 4) { w = k; why = 'sở hữu cả 4 bãi biển'; break; }
    }
    if (w === null) return false;
    s.winner = w; s.why = why; s.phase = 'over';
    log(s, `${s.players[w].name} thắng: ${why}`);
    return true;
  }

  return { newGame, apply, builds, rent, worth, value, upCost, canUpgrade, canFly, canFest, festX, LEVELS, MAX_LV, JAIL_FINE, FLY_COST, FEST_COST, START_BONUS, BOARD };
})();

if (typeof module !== 'undefined') module.exports = Rules;
