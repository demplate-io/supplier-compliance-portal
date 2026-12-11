import { Navigate, Route, Routes } from "react-router-dom";

import { AppLayout } from "@/app/layout/AppLayout";
import { CaseLayout } from "@/app/layout/CaseLayout";
import { AuthProvider, RequireAuth } from "@/auth/AuthProvider";
import { LoginPage } from "@/auth/LoginPage";
import { InProgressPage, OpenPage } from "@/features/case-queue/CaseQueuePage";
import { CataloguePage } from "@/features/catalogue/CataloguePage";
import { CatalogueToyPage } from "@/features/catalogue/CatalogueToyPage";
import { ResolvedPage } from "@/features/resolved/ResolvedPage";
import { paths } from "@/shared/routes";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path={paths.login} element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route element={<CaseLayout />}>
            <Route index element={<OpenPage />} />
            <Route path="progress" element={<InProgressPage />} />
            <Route path="resolved" element={<ResolvedPage />} />
          </Route>
          <Route path="catalogue" element={<CataloguePage />} />
          <Route path="catalogue/:toyId" element={<CatalogueToyPage />} />
        </Route>
        <Route path="*" element={<Navigate to={paths.open} replace />} />
      </Routes>
    </AuthProvider>
  );
}
