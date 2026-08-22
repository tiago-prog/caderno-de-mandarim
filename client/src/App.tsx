import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./final-tune.css";
import "./scroll-foundation.css";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import Reader from "./pages/Reader";
import Review from "./pages/Review";
import Texts from "./pages/Texts";
import Words from "./pages/Words";
import { Route, Switch } from "wouter";

function Router() { return <Switch><Route path="/" component={Home} /><Route path="/words" component={Words} /><Route path="/texts" component={Texts} /><Route path="/review" component={Review} /><Route path="/reader/:id" component={Reader} /><Route component={NotFound} /></Switch>; }

export default function App() { return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster richColors closeButton position="top-right" visibleToasts={3} duration={4200} /><Router /></TooltipProvider></ThemeProvider></ErrorBoundary>; }
