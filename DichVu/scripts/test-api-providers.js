const https = require('https');

async function testCanboso(name, token) {
  console.log(`\n=== Testing ${name} (canboso.com) ===`);
  const urls = [
    'https://canboso.com/api/v1/user/profile',
    'https://canboso.com/api/v1/products',
    'https://canboso.com/api/v1/me',
    'https://canboso.com/api/user/info',
    'https://canboso.com/api/products'
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'token': token,
          'x-api-key': token,
          'api-token': token,
          'Accept': 'application/json'
        }
      });
      console.log(`[${res.status}] ${url}`);
      if (res.ok) {
        const data = await res.json();
        console.log(`Response data from ${url}:`, JSON.stringify(data).slice(0, 300));
        break;
      }
    } catch (e) {
      console.log(`Error ${url}:`, e.message);
    }
  }
}

async function testKhoMMO(token) {
  console.log(`\n=== Testing Kho MMO (api.khommo.vn) ===`);
  const urls = [
    'https://api.khommo.vn/api/v1/user/balance',
    'https://api.khommo.vn/api/v1/products',
    'https://api.khommo.vn/partner/v1/products',
    'https://api.khommo.vn/partner/products',
    'https://api.khommo.vn/api/user/info'
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'api-key': token,
          'x-api-key': token,
          'Accept': 'application/json'
        }
      });
      console.log(`[${res.status}] ${url}`);
      if (res.ok) {
        const data = await res.json();
        console.log(`Response data from ${url}:`, JSON.stringify(data).slice(0, 300));
        break;
      }
    } catch (e) {
      console.log(`Error ${url}:`, e.message);
    }
  }
}

async function testDbot(token) {
  console.log(`\n=== Testing Cho Dau Moi (dbot.pro.vn) ===`);
  const urls = [
    'https://dbot.pro.vn/api/v1/products',
    'https://dbot.pro.vn/api/user/info',
    'https://dbot.pro.vn/api/v1/user/balance',
    'https://dbot.pro.vn/api/products'
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'api-key': token,
          'token': token,
          'Accept': 'application/json'
        }
      });
      console.log(`[${res.status}] ${url}`);
      if (res.ok) {
        const data = await res.json();
        console.log(`Response data from ${url}:`, JSON.stringify(data).slice(0, 300));
        break;
      }
    } catch (e) {
      console.log(`Error ${url}:`, e.message);
    }
  }
}

async function main() {
  await testCanboso('DKey', 'tgb_67d29cc012c999717a1f645ca0fb0079de354bf09d5af05e');
  await testCanboso('HXN', 'tgb_8813c30a3c6f232192884ca050d9e5822e8955989ad932f2');
  await testKhoMMO('brk_66ba6f1e26e8df69df2dab56bf7400d3354ceb001d074023');
  await testDbot('dbot_ceb5d392136482bef5617717bb099c1f');
}

main();
