// Luật cờ tỷ phú: hàm thuần, không đụng tới giao diện.
// Dùng chung cho trình duyệt, cho test bằng Node, và sau này cho server.
const Rules = (() => {
  // 1 xu = 1.000 trong bộ luật. Bộ luật không cho công thức tiền thuê: lấy tỉ lệ giữa các cấp trong bảng minh hoạ (30:60:120:250:400).
  const START_BONUS = 300, JAIL_FINE = 200, FLY_COST = 50, HOST_COST = 50, UPGRADE = 0.6, SELL = 0.75, MAX_LV = 4, JAIL_TURNS = 3, TAX = 0.1, FESTS = 3;
  const RENT = [0.15, 0.3, 0.6, 1.25, 2], BEACH_RENT = [25, 50, 100, 100];
  const LEVELS = ['Đất trống', '1 nhà', '2 nhà', '3 nhà', 'Khách sạn'];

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
  const JAIL = BOARD.findIndex(t => t.kind === 'jail'), AIRPORT = BOARD.findIndex(t => t.kind === 'airport');

  // run trả về state nếu thẻ tự lo phần còn lại của lượt (chọn ô, đi tiếp tới ô khác); không trả gì thì hết lượt
  const CARDS = [
    { text: 'Tiền thưởng: +150 xu', run: (s, p) => { p.cash += 150; } },
    { text: 'Tiền phạt: −100 xu', run: s => pay(s, s.turn, null, 100) },
    { text: 'Sinh nhật: mỗi người tặng bạn 50 xu', run: s => s.players.forEach((q, k) => { if (k !== s.turn && !q.out) pay(s, k, s.turn, 50); }) },
    { text: 'Về ô Bắt đầu', run: (s, p) => moveTo(s, p, 0) },
    { text: 'Ra Đảo hoang', run: (s, p) => goJail(s, p) },
    { text: 'Ra Sân bay', run: (s, p, rnd) => { moveTo(s, p, AIRPORT); return land(s, rnd); } },
    { text: 'Tới ô Thuế gần nhất', run: (s, p, rnd) => { const n = BOARD.length; let i = p.pos; do i = (i + 1) % n; while (BOARD[i].kind !== 'tax'); moveTo(s, p, i); return land(s, rnd); } },
    { text: 'Thẻ thoát đảo (giữ lại dùng sau)', run: (s, p) => { p.jailCard = true; } },
    { text: 'Giảm tiền thuê: lần thuê tới trả một nửa', run: (s, p) => { p.half = true; } },
    { text: 'Tăng tiền thuê: lần thuê tới trả gấp đôi', run: (s, p) => { p.twice = true; } },
    { text: 'Động đất: một thành phố của đối thủ mất 1 cấp', run: s => choose(s, 'quake') },
    { text: 'Bảo vệ: một tài sản của bạn không bị động đất, ép bán', run: s => choose(s, 'shield') },
    { text: 'Ép bán: đối thủ phải bán một tài sản cho ngân hàng', run: s => choose(s, 'sell') },
  ];

  // rnd: có thì chọn ngẫu nhiên người đi đầu và 3 thành phố lễ hội; step: vốn cộng thêm theo thứ tự lượt (luật giải đấu)
  function newGame(names, cash = 2000, { step = 0, rnd = null } = {}) {
    const n = names.length, first = rnd ? Math.floor(rnd() * n) : 0, fests = [];
    const cities = BOARD.map((t, i) => i).filter(i => BOARD[i].kind === 'land');
    if (rnd) while (fests.length < FESTS) fests.push(cities.splice(Math.floor(rnd() * cities.length), 1)[0]);
    return {
      board: BOARD,
      players: names.map((name, k) => ({ name, cash: cash + step * ((k - first + n) % n), pos: 0, jail: 0, out: false, laps: 0, fly: false, jailCard: false, half: false, twice: false })),
      turn: first, owner: BOARD.map(() => null), level: BOARD.map(() => 0), shield: BOARD.map(() => false),
      fests, host: null, hosted: 0,                    // lễ hội (cả ván); ô đang đăng cai giải đấu và số lần đã tổ chức
      doubles: 0, phase: 'roll', pending: null, dice: null, card: null, winner: null, why: '', log: ['Ván mới bắt đầu'],
    };
  }

  const log = (s, m) => { s.log.push(m); if (s.log.length > 60) s.log.shift(); };
  const upCost = t => Math.round(t.price * UPGRADE);
  const value = (s, i) => s.board[i].price + s.level[i] * upCost(s.board[i]);
  const assets = (s, k) => s.owner.reduce((sum, o, i) => sum + (o === k ? value(s, i) : 0), 0);
  const worth = (s, k) => s.players[k].cash + assets(s, k);
  const fullGroup = (s, g, k) => s.board.every((b, j) => b.kind !== 'land' || b.group !== g || s.owner[j] === k);
  const release = (s, i) => { s.owner[i] = null; s.level[i] = 0; s.shield[i] = false; if (s.host === i) s.host = null; };

  // Các mức xây người đang đi được chọn khi dừng ở ô, kèm tổng tiền. Chưa qua Bắt đầu lần nào: tối đa 2 nhà; sau đó tối đa 3 nhà.
  // Khách sạn: chỉ khi quay lại ô đã có 3 nhà (vừa mua lại, pending.fresh, thì chưa được).
  function builds(s, i) {
    const t = s.board[i], empty = s.owner[i] === null, lv = s.level[i];
    if (t.kind !== 'land') return [{ level: 0, cost: t.price }];
    const from = empty ? 0 : lv + 1, to = !empty && lv === MAX_LV - 1 && !s.pending?.fresh ? MAX_LV : s.players[s.turn].laps ? 3 : 2;
    return Array.from({ length: Math.max(0, to - from + 1) }, (_, n) => ({ level: from + n, cost: (empty ? t.price : 0) + (from + n - lv) * upCost(t) }));
  }

  // hệ số tăng thêm của ô: lễ hội ×2, đăng cai ×2, ×3, ×4…; có cả hai thì nhân với nhau
  const hostX = s => s.hosted + 1;
  const boost = (s, i) => (s.fests.includes(i) ? 2 : 1) * (s.host === i ? hostX(s) : 1);

  function rent(s, i) {
    const t = s.board[i], o = s.owner[i];
    if (o === null) return 0;
    if (t.kind === 'beach') return BEACH_RENT[s.board.filter((b, j) => b.kind === 'beach' && s.owner[j] === o).length - 1];
    return Math.round(t.price * RENT[s.level[i]]) * (fullGroup(s, t.group, o) ? 2 : 1) * boost(s, i);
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
        p.cash -= JAIL_FINE; p.jail = 0; log(s, `${p.name} nộp ${JAIL_FINE} xu rời đảo, được đổ xúc xắc`);
        return s;
      case 'useCard':
        if (s.phase !== 'roll' || !p.jail || !p.jailCard) return s0;
        p.jailCard = false; p.jail = 0; log(s, `${p.name} dùng thẻ thoát đảo, được đổ xúc xắc`);
        return s;
      case 'fly':
        if (s.phase !== 'roll' || !canFly(s, p, a.tile)) return s0;
        p.fly = false; s.doubles = 0; p.cash -= FLY_COST; log(s, `${p.name} trả ${FLY_COST} xu du lịch tới ${s.board[a.tile].name}`);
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
          log(s, `${p.name} mua lại ${t.name} của ${s.players[s.owner[tile]].name} (−${cost})`);
          s.owner[tile] = s.turn; s.shield[tile] = false; // quyền đăng cai và lễ hội đi theo ô
          s.pending.fresh = true;
          return askUpgrade(s, tile) || endTurn(s);       // mua lại xong được xây tiếp luôn
        }
        log(s, type === 'upgrade' ? `${p.name} xây ${t.name} lên ${LEVELS[pick.level]} (−${cost})`
          : `${p.name} mua ${t.name}${pick.level ? ` và xây ${LEVELS[pick.level]}` : ''} (−${cost})`);
        s.owner[tile] = s.turn; s.level[tile] = pick.level;
        return endTurn(s);
      }
      case 'pick': {
        if (s.phase !== 'pick') return s0;
        const { type, cost } = s.pending, i = a.tile;
        if (i === null) { log(s, `${p.name} bỏ qua`); return endTurn(s); }
        if (!canPick(s, i)) return s0;
        const name = s.board[i].name, q = s.players[s.owner[i]];
        if (type === 'host') {
          p.cash -= cost; s.host = i; s.hosted++;
          log(s, `${p.name} trả ${cost} xu đăng cai giải đấu ở ${name}: tiền thuê ×${hostX(s)}`);
        } else if (type === 'quake') { s.level[i]--; log(s, `Động đất: ${name} của ${q.name} còn ${LEVELS[s.level[i]]}`); }
        else if (type === 'shield') { s.shield[i] = true; log(s, `${p.name} bảo vệ ${name}`); }
        else sellOff(s, i);
        return endTurn(s);
      }
      case 'quit':                                       // rời trận: tài sản về ngân hàng
        s.doubles = 0; log(s, `${p.name} rời trận`); leave(s, s.turn);
        return endTurn(s);
      case 'timeup': {                                   // hết giờ (đồng hồ do giao diện giữ): ai nhiều vốn nhất thì thắng
        const alive = s.players.map((_, k) => k).filter(k => !s.players[k].out);
        const w = alive.reduce((x, y) => (worth(s, y) > worth(s, x) ? y : x));
        return win(s, w, `có tổng vốn cao nhất khi hết giờ (${worth(s, w).toLocaleString('vi-VN')} xu)`);
      }
    }
    return s0;
  }

  function roll(s, p, [d1, d2], rnd) {
    s.dice = [d1, d2];
    const dbl = d1 === d2;
    log(s, `${p.name} đổ ${d1} + ${d2}`);
    if (p.jail) {
      s.doubles = 0;                                   // ra tù bằng đôi thì không được đổ thêm
      if (dbl) log(s, `${p.name} đổ đôi, rời đảo`);
      else if (--p.jail > 0) { log(s, `${p.name} ở lại đảo`); return endTurn(s); }
      else log(s, `${p.name} hết hạn bị giữ`);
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
    p.jail = JAIL_TURNS; log(s, `${p.name} bị giữ ở ${s.board[JAIL].name}`);
  }
  // du lịch: phải đủ tiền, tới đất chưa có chủ hoặc của mình
  const canFly = (s, p, i) => p.fly && p.cash >= FLY_COST && !!s.board[i] && ['land', 'beach'].includes(s.board[i].kind) && (s.owner[i] === null || s.owner[i] === s.turn);
  // ô chọn được cho việc đang chờ: đăng cai giải đấu hoặc thẻ cơ hội. Khách sạn và ô được bảo vệ không bị phá.
  function canPick(s, i, type = s.pending.type) {
    const o = s.owner[i], city = s.board[i].kind === 'land';
    if (o === null) return false;
    if (type === 'host') return o === s.turn && city;
    if (type === 'shield') return o === s.turn && !s.shield[i];
    return o !== s.turn && !s.shield[i] && s.level[i] < MAX_LV && (type === 'sell' || s.level[i] > 0);
  }
  function choose(s, type, cost = 0) {
    if (!s.board.some((_, i) => canPick(s, i, type))) return void log(s, 'Không có ô nào phù hợp');
    s.phase = 'pick'; s.pending = { type, cost };
    return s;
  }

  const ask = (s, type, tile, cost, fresh = false) => { s.phase = 'decide'; s.pending = { type, tile, cost, fresh }; return s; };

  const askUpgrade = (s, i) => { const b = builds(s, i); return b.length ? ask(s, 'upgrade', i, b[0].cost, s.pending?.fresh) : null; };

  function land(s, rnd) {
    const p = s.players[s.turn], i = p.pos, t = s.board[i], o = s.owner[i];
    switch (t.kind) {
      case 'land': case 'beach': {
        if (o === null) return ask(s, 'buy', i, t.price);
        if (o === s.turn) {
          if (t.kind === 'land' && askUpgrade(s, i)) return s;
          break;
        }
        const r = Math.round(rent(s, i) * (p.half ? .5 : 1) * (p.twice ? 2 : 1)); // thẻ giữ sẵn tự dùng
        log(s, `${p.name} trả ${s.players[o].name} ${r} xu tiền thuê ${t.name}${p.half ? ' (thẻ giảm nửa)' : ''}${p.twice ? ' (thẻ gấp đôi)' : ''}`);
        p.half = p.twice = false;
        pay(s, s.turn, o, r);
        // không mua lại được bãi biển và khách sạn
        if (!p.out && t.kind === 'land' && s.level[i] < MAX_LV) return ask(s, 'buyout', i, 2 * value(s, i));
        break;
      }
      case 'jail': goJail(s, p); break;
      case 'tax': {
        const tax = Math.round(TAX * assets(s, s.turn));
        log(s, `${p.name} đóng thuế ${tax} xu`); pay(s, s.turn, null, tax); break;
      }
      case 'festival':
        if (p.cash < HOST_COST) log(s, `${p.name} không đủ ${HOST_COST} xu đăng cai`);
        else if (choose(s, 'host', HOST_COST)) return s;
        break;
      case 'airport': p.fly = true; log(s, `${p.name} lượt sau được trả ${FLY_COST} xu đi du lịch`); break;
      case 'chance': {
        const c = CARDS[Math.floor(rnd() * CARDS.length)];
        s.card = c.text; log(s, `${p.name} rút thẻ: ${c.text}`);
        if (c.run(s, p, rnd)) return s;
        break;
      }
    }
    return endTurn(s);
  }

  function leave(s, k) {
    const p = s.players[k];
    p.out = true; p.cash = 0; p.jail = 0;
    s.owner.forEach((o, i) => { if (o === k) release(s, i); });
  }
  function sellOff(s, i) {
    const p = s.players[s.owner[i]], got = Math.floor(value(s, i) * SELL);
    p.cash += got; release(s, i);
    log(s, `${p.name} bán ${s.board[i].name} cho ngân hàng +${got}`);
  }

  // Bên trả thiếu tiền thì bán đất cho ngân hàng 75%, bán hết vẫn thiếu thì phá sản.
  function pay(s, from, to, amt) {
    const p = s.players[from];
    raise(s, from, amt);
    const paid = Math.min(p.cash, amt);
    p.cash -= paid;
    if (to !== null) s.players[to].cash += paid;
    if (paid < amt) {
      log(s, `${p.name} phá sản`); leave(s, from);
    }
  }

  // shortcut: tự bán ô rẻ nhất trước, người chơi không được chọn; làm màn chọn ô khi lên bản online
  function raise(s, k, amt) {
    const p = s.players[k];
    while (p.cash < amt) {
      const mine = s.owner.map((o, j) => (o === k ? j : -1)).filter(j => j >= 0);
      if (!mine.length) return;
      sellOff(s, mine.reduce((a, b) => (value(s, b) < value(s, a) ? b : a)));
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

  // Thắng theo cạnh: đủ mọi tài sản mua được trên một cạnh, kể cả bãi biển (cạnh cuối của bàn này chỉ có 2 thành phố nên chỉ tính thành phố thì quá dễ)
  const fullSide = (s, k) => [0, 8, 16, 24].some(c => s.board.every((b, j) => j < c || j > c + 7 || !['land', 'beach'].includes(b.kind) || s.owner[j] === k));

  function checkWin(s) {
    const alive = s.players.map((p, k) => k).filter(k => !s.players[k].out);
    if (alive.length === 1) return win(s, alive[0], 'là người cuối cùng còn trong trận');
    for (const k of alive) {
      const groups = new Set(s.board.filter(b => b.kind === 'land' && fullGroup(s, b.group, k)).map(b => b.group)).size;
      if (s.board.every((b, j) => b.kind !== 'beach' || s.owner[j] === k)) return win(s, k, 'sở hữu cả 4 bãi biển');
      if (groups >= 3) return win(s, k, 'độc quyền 3 nhóm màu');
      if (fullSide(s, k)) return win(s, k, 'sở hữu trọn một cạnh bàn cờ');
    }
    return null;
  }
  function win(s, k, why) {
    s.winner = k; s.why = why; s.phase = 'over'; s.pending = null;
    log(s, `${s.players[k].name} thắng: ${why}`);
    return s;
  }

  return { newGame, apply, builds, rent, boost, hostX, worth, value, upCost, canFly, canPick, LEVELS, MAX_LV, JAIL_FINE, FLY_COST, HOST_COST, START_BONUS, BOARD, CARDS };
})();

if (typeof module !== 'undefined') module.exports = Rules;
