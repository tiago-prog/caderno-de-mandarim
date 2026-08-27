import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./final-tune.css";
import "./scroll-foundation.css";
import "./profile.css";
import "./social.css";
import "./lexical-coverage.css";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";

const Reader = lazy(() => import("./pages/Reader"));
const Review = lazy(() => import("./pages/Review"));
const Texts = lazy(() => import("./pages/Texts"));
const Words = lazy(() => import("./pages/Words"));
const Profile = lazy(() => import("./pages/Profile"));
const PublicProfile = lazy(() => import("./pages/PublicProfile"));
const Social = lazy(() => import("./pages/Social"));
const LexicalCoverage = lazy(() => import("./pages/LexicalCoverage"));

function RouteFallback() { return <main role="status" aria-live="polite" style={{ display: "grid", minHeight: "100dvh", placeContent: "center", gap: 10, background: "var(--paper)", color: "var(--ink-soft)", textAlign: "center" }}><span className="brand-seal" style={{ justifySelf: "center" }}>生</span><span>Preparando o caderno…</span></main>; }

function Router() { return <Suspense fallback={<RouteFallback />}><Switch><Route path="/" component={Home} /><Route path="/words" component={Words} /><Route path="/texts" component={Texts} /><Route path="/review" component={Review} /><Route path="/profile" component={Profile} /><Route path="/dictionary-coverage" component={LexicalCoverage} /><Route path="/people/:handle" component={PublicProfile} /><Route path="/social" component={Social} /><Route path="/reader/:id" component={Reader} /><Route component={NotFound} /></Switch></Suspense>; }

export default function App() { return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster richColors closeButton position="top-right" visibleToasts={3} duration={4200} /><Router /></TooltipProvider></ThemeProvider></ErrorBoundary>; }
