const fs = require('fs');
const path = require('path');

function replaceInFile(filePath, searchStr, replaceStr) {
  let content = fs.readFileSync(filePath, 'utf8');
  const isCRLF = content.includes('\r\n');
  const normalizedSearch = searchStr.replace(/\r\n/g, '\n');
  const normalizedContent = content.replace(/\r\n/g, '\n');

  if (!normalizedContent.includes(normalizedSearch)) {
    console.error(`Search string not found in ${filePath}`);
    return false;
  }

  const updatedContent = normalizedContent.replace(normalizedSearch, replaceStr.replace(/\r\n/g, '\n'));
  fs.writeFileSync(filePath, isCRLF ? updatedContent.replace(/\n/g, '\r\n') : updatedContent, 'utf8');
  console.log(`Successfully updated ${filePath}`);
  return true;
}

// 1. Fix src/middleware.ts
replaceInFile(
  'src/middleware.ts',
  `  // Allow internal daemon / cron workers with secret header
  const internalSecret = req.headers.get("x-internal-secret") || req.headers.get("x-cron-secret");
  const expectedSecret = process.env.CRON_SECRET || "internal_sync_secret_token";
  if (internalSecret && internalSecret === expectedSecret) {
    return NextResponse.next();
  }`,
  `  // Allow internal daemon / cron workers with secret header only when securely configured
  const internalSecret = req.headers.get("x-internal-secret") || req.headers.get("x-cron-secret");
  const expectedSecret = process.env.CRON_SECRET;
  if (expectedSecret && expectedSecret.trim().length >= 16 && internalSecret === expectedSecret) {
    return NextResponse.next();
  }`
);

// 2. Fix src/app/api/orders/[orderCode]/status/route.ts (IDOR vulnerability)
replaceInFile(
  'src/app/api/orders/[orderCode]/status/route.ts',
  `import { NextResponse } from "next/server";
import { getOrderDetails } from "@/services/order.service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";`,
  `import { NextResponse } from "next/server";
import { getOrderDetails } from "@/services/order.service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { getUserSession } from "@/lib/user-auth";`
);

replaceInFile(
  'src/app/api/orders/[orderCode]/status/route.ts',
  `    const isGuest = !order.userId;
    const isTokenExpired = Boolean(
      order.createdAt &&
        Date.now() - new Date(order.createdAt).getTime() >
          30 * 24 * 60 * 60 * 1000
    );

    const isTokenValid =
      !isGuest ||
      (Boolean(token) && token === order.accessToken && !isTokenExpired);`,
  `    const isTokenExpired = Boolean(
      order.createdAt &&
        Date.now() - new Date(order.createdAt).getTime() >
          30 * 24 * 60 * 60 * 1000
    );

    // Verify ownership: if order belongs to registered user, user must be logged in as owner
    let isUserOwner = false;
    if (order.userId) {
      try {
        const session = await getUserSession(_request);
        if (session && session.userId === order.userId) {
          isUserOwner = true;
        }
      } catch {
        isUserOwner = false;
      }
    }

    const isTokenValid =
      isUserOwner ||
      (Boolean(token) && token === order.accessToken && !isTokenExpired);`
);

// 3. Fix src/components/FloatingSupport.tsx (React Rules of Hooks violation)
replaceInFile(
  'src/components/FloatingSupport.tsx',
  `export default function FloatingSupport() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  // Automatically hide on admin routes
  if (pathname.startsWith("/admin")) {
    return null;
  }

  // Dismiss popup on outside click`,
  `export default function FloatingSupport() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  // Dismiss popup on outside click`
);

replaceInFile(
  'src/components/FloatingSupport.tsx',
  `  // Hide initial tooltip after 8 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowTooltip(false);
    }, 8000);
    return () => clearTimeout(timer);
  }, []);

  return (`,
  `  // Hide initial tooltip after 8 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowTooltip(false);
    }, 8000);
    return () => clearTimeout(timer);
  }, []);

  // Automatically hide on admin routes (placed after hooks to respect Rules of Hooks)
  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (`
);

// 4. Fix Footer.tsx py-0.2
replaceInFile(
  'src/components/Footer.tsx',
  `py-0.2 rounded-full`,
  `py-0.5 rounded-full`
);

// 5. Fix CatalogExplorer.tsx py-0.2
replaceInFile(
  'src/components/CatalogExplorer.tsx',
  `py-0.2 rounded-full`,
  `py-0.5 rounded-full`
);

// 6. Fix CartDrawer.tsx dark:hover:bg-slate-750 and z-index
replaceInFile(
  'src/components/CartDrawer.tsx',
  `dark:hover:bg-slate-750`,
  `dark:hover:bg-slate-700`
);
replaceInFile(
  'src/components/CartDrawer.tsx',
  `className="fixed inset-0 z-50 overflow-hidden"`,
  `className="fixed inset-0 z-[60] overflow-hidden"`
);

// 7. Fix ctv/page.tsx bg-slate-850
replaceInFile(
  'src/app/ctv/page.tsx',
  `bg-slate-850`,
  `bg-slate-800`
);

console.log('Core fixes applied successfully!');
