const fs = require('fs');

async function searchAll() {
  const dkeyKey = 'tgb_67d29cc012c999717a1f645ca0fb0079de354bf09d5af05e';
  const hxnKey = 'tgb_8813c30a3c6f232192884ca050d9e5822e8955989ad932f2';
  const dbotKey = 'dbot_ceb5d392136482bef5617717bb099c1f';
  const khommoKey = 'brk_66ba6f1e26e8df69df2dab56bf7400d3354ceb001d074023';

  console.log('Fetching all catalogs...');
  const [dkeyRes, hxnRes, dbotRes, khommoRes] = await Promise.all([
    fetch(`https://canboso.com/api/v2/telegram-buyer/products?key=${dkeyKey}`).then(r => r.json()),
    fetch(`https://canboso.com/api/v2/telegram-buyer/products?key=${hxnKey}`).then(r => r.json()),
    fetch('https://dbot.pro.vn/public-api/v1/products', { headers: { 'X-API-Key': dbotKey } }).then(r => r.json()),
    fetch('https://api.khommo.vn/api/partner/v1/products?limit=500', { headers: { 'Authorization': `Bearer ${khommoKey}` } }).then(r => r.json())
  ]);

  const dkeyProds = dkeyRes.products || [];
  const hxnProds = hxnRes.products || [];
  const dbotProds = dbotRes.products || [];
  const khommoProds = khommoRes.data || [];

  console.log(`Loaded: DKey (${dkeyProds.length}), HXN (${hxnProds.length}), DBot (${dbotProds.length}), KhoMMO (${khommoProds.length})`);

  function findMatches(keyword) {
    console.log(`\n=================== KEYWORD: "${keyword}" ===================`);
    const kw = keyword.toLowerCase();
    
    console.log(`--- DKEY ---`);
    dkeyProds.filter(p => p.name?.toLowerCase().includes(kw)).forEach(p => {
      console.log(`  [${p.productId}] ${p.name} | Price: ${p.price?.amount}đ | Stock: ${p.availability?.available}`);
    });

    console.log(`--- HXN ---`);
    hxnProds.filter(p => p.name?.toLowerCase().includes(kw)).forEach(p => {
      console.log(`  [${p.productId}] ${p.name} | Price: ${p.price?.amount}đ | Stock: ${p.availability?.available}`);
    });

    console.log(`--- DBOT (Chợ Đầu Mối) ---`);
    dbotProds.filter(p => p.name?.toLowerCase().includes(kw)).forEach(p => {
      console.log(`  [${p.id}] ${p.name} | Price: ${p.discount_price || p.price}đ | Stock: ${p.stock}`);
    });

    console.log(`--- KhoMMO ---`);
    khommoProds.filter(p => p.name?.toLowerCase().includes(kw)).forEach(p => {
      console.log(`  [${p.id} / ${p.sku}] ${p.name} | Price: ${p.priceVnd}đ | Stock: ${p.inStock ? p.stock : 0}`);
    });
  }

  findMatches('capcut');
  findMatches('chatgpt');
  findMatches('gpt');
  findMatches('gemini');
  findMatches('canva');
  findMatches('office');
  findMatches('nord');
}

searchAll();
