import { Outlet, createRootRoute } from "@tanstack/react-router";
import { ToastProvider } from "../components/ui/toast";

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  return (
    <ToastProvider>
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <div className="fixed top-0 left-0 w-full h-screen pointer-events-none z-0 overflow-hidden">
          <div className="absolute top-[-10%] left-[-10%] w-[60vw] h-[60vw] bg-stone-200/20 dark:bg-amber-900/10 rounded-full blur-[100px] mix-blend-multiply dark:mix-blend-screen transition-colors duration-1000"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw]  dark:bg-indigo-900/15 rounded-full blur-[120px] mix-blend-multiply dark:mix-blend-screen transition-colors duration-1000"></div>
        </div>
        <Outlet />
        {/* 全局纸面噪声：只负责纹理，不接收指针事件 */}
        <div
          aria-hidden
          className="bg-noise"
        />
      </div>
    </ToastProvider>
  );
}
