import React from 'react';

export default function AdminRouteLayout({ children }: { children: React.ReactNode }) {
  // This layout wraps your admin page. It can contain providers or other
  // shared UI that sits outside the tabbed interface.
  return <>{children}</>;
}