import { test } from '@e2e-dev/web';
import { expect } from 'e2e';

// Hosted sign-ups opened for launch (#156): the homepage sends people to
// /signup rather than collecting a waitlist address.
test('the homepage renders the hero and points to sign-up', async ({ app, screen }) => {
  await app.open('/');
  await expect(
    screen.getByRole('heading', 'The open-source form builder for marketers.', { level: 1 }),
  ).toBeVisible();
  // Header, hero, the closing section and the footer.
  await expect(screen.getByRole('link', 'Start free')).toHaveCount(4);
  await expect(screen.getByRole('button', 'Join the waitlist')).toHaveCount(0);
});
