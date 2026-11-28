import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { RouterDevtools } from '@/app/devtools';
import type { RouterContext } from '@/app/router-context';

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

function RootLayout() {
  return (
    <>
      <Outlet />
      <RouterDevtools />
    </>
  );
}
