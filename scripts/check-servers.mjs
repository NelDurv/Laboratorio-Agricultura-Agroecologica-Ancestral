import http from 'http';

function fetch(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve({ status: res.statusCode, body: d }));
    }).on('error', reject);
  });
}

const [fe, api] = await Promise.all([
  fetch('http://localhost:3000/').catch(e => ({ status: 'ERR', body: e.code })),
  fetch('http://localhost:3001/api/knowledge/list?type=manual').catch(e => ({ status: 'ERR', body: e.code })),
]);

console.log('FE:', fe.status, '| hasRoot:', typeof fe.body === 'string' && fe.body.includes('id="root"'), '| size:', fe.body?.length);
console.log('API:', api.status, '| hasInicio:', typeof api.body === 'string' && api.body.includes('"inicio"'), '| size:', api.body?.length);
