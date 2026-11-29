// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import 'dotenv/config';
import { createApp } from './app.ts';

const port = Number(process.env.PORT || 4000);
const { app } = createApp();

app.listen(port, () => {
  console.log(`SmartExam API server listening on http://localhost:${port}`);
});
