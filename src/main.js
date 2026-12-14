import { initHomeRuntime } from './homeRuntime.js';
import { registerPageCleanup } from './pageLifecycle.js';

const runtime = initHomeRuntime({ isSwap: false });
registerPageCleanup(runtime.destroy);
