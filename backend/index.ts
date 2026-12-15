import { app } from './src/app';
import { config } from './src/config';

app.listen(config.port, config.ip, () => {
  console.log(`Server running on http://${config.ip}:${config.port}\nCheck status on http://${config.ip}:${config.port}/health`);
});
