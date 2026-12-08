const http = require('http');

http.get('http://localhost:3000/', (res) => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => {
    const matches = data.match(/src="\/assets\/([^"]+\.js)/g);
    if (matches) matches.forEach(f => console.log(f));
    console.log('HTML length:', data.length);
    console.log('Has root:', data.includes('id="root"'));
    console.log('Status:', res.statusCode);
  });
}).on('error', e => console.error('Error:', e.message));
