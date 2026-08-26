import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const app = fs.readFileSync(path.resolve(import.meta.dirname, "..", "App.tsx"), "utf8");

describe("divisão de rotas", () => {
  it("mantém o dashboard inicial e carrega as rotas de estudo sob demanda", () => {
    expect(app).toContain('import Home from "./pages/Home"');
    expect(app).toContain('lazy(() => import("./pages/Reader"))');
    expect(app).toContain('lazy(() => import("./pages/Review"))');
    expect(app).toContain('lazy(() => import("./pages/Texts"))');
    expect(app).toContain('lazy(() => import("./pages/Words"))');
    expect(app).toContain('lazy(() => import("./pages/PublicProfile"))');
    expect(app).toContain('<Route path="/people/:handle" component={PublicProfile} />');
  });

  it("mantém um fallback acessível enquanto a rota é carregada", () => {
    expect(app).toContain('role="status"');
    expect(app).toContain('aria-live="polite"');
    expect(app).toContain("<Suspense fallback={<RouteFallback />}>" );
  });
});
