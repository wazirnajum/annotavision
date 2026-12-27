// Vercel Function: /api/contact. All logic lives in src/server/contact.ts so it can be tested.
import { handleContact, type Deps } from '../src/server/contact';
import { createDeps } from '../src/server/deps';

let deps: Deps | undefined;
export default {
  fetch(request: Request) {
    deps ??= createDeps(process.env);
    return handleContact(request, deps);
  },
};
