import { screen } from '@testing-library/react';
import { act } from 'react';
import { expect, it } from 'vitest';

it('mounts the application from the production frontend entry point', async () => {
  document.body.innerHTML = '<div id="root"></div>';

  await act(async () => {
    await import('../../src/main');
  });

  expect(screen.getByRole('heading', { name: 'Machberet' })).toBeVisible();
});
