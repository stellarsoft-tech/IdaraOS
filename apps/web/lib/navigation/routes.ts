/**
 * Route configuration for navigation and breadcrumbs
 */

export interface RouteConfig {
  path: string
  label: string
  icon?: string
  parent?: string
  description?: string
}

/**
 * Central route registry
 * Add new routes here when creating modules
 */
export const routes: Record<string, RouteConfig> = {
  // Dashboard
  dashboard: {
    path: "/dashboard",
    label: "Dashboard",
  },
  
  // People
  people: {
    path: "/people",
    label: "People",
  },
  "people.directory": {
    path: "/people/directory",
    label: "Directory",
    parent: "people",
  },
  "people.teams": {
    path: "/people/teams",
    label: "Teams",
    parent: "people",
    description: "Manage organizational teams",
  },
  "people.roles": {
    path: "/people/roles",
    label: "Roles",
    parent: "people",
    description: "Define organizational role hierarchy",
  },
  "people.access-groups": {
    path: "/people/access-groups",
    label: "Access Groups",
    parent: "people",
    description: "Define least-privilege access bundles by role and responsibility",
  },
  "people.access-register": {
    path: "/people/access-register",
    label: "Access Register",
    parent: "people",
    description: "Track access groups assigned to users and review status",
  },
  "people.workflows": {
    path: "/people/workflows",
    label: "Workflows",
    parent: "people",
    description: "Onboarding, offboarding & other people workflows",
  },
  "people.audit-log": {
    path: "/people/audit-log",
    label: "Audit Log",
    parent: "people",
    description: "Activity history for people records",
  },
  "people.settings": {
    path: "/people/settings",
    label: "Settings",
    parent: "people",
    description: "Configure People & HR module settings",
  },
  
  // Security
  security: {
    path: "/security",
    label: "Security",
    description: "Security and compliance management",
  },
  "security.risks": {
    path: "/security/risks",
    label: "Risk Register",
    parent: "security",
    description: "Identify and manage security risks",
  },
  "security.controls": {
    path: "/security/controls",
    label: "Controls Library",
    parent: "security",
    description: "Manage security controls and their implementation",
  },
  "security.evidence": {
    path: "/security/evidence",
    label: "Evidence Store",
    parent: "security",
    description: "Central repository for compliance artifacts",
  },
  "security.audits": {
    path: "/security/audits",
    label: "Audits",
    parent: "security",
    description: "Track internal and external audits",
  },
  "security.objectives": {
    path: "/security/objectives",
    label: "Objectives",
    parent: "security",
    description: "Security objectives and improvement plans",
  },
  "security.achievements": {
    path: "/security/achievements",
    label: "Achievements",
    parent: "security",
    description: "Security achievements by reporting year",
  },
  "security.incidents": {
    path: "/security/incidents",
    label: "Incident Management",
    parent: "security",
    description: "Information security incident register and response",
  },
  "security.nonconformities": {
    path: "/security/nonconformities",
    label: "Nonconformity & Corrective Action",
    parent: "security",
    description: "Nonconformities, root cause analysis, and corrective actions",
  },
  "security.training": {
    path: "/security/training",
    label: "Training Courses",
    parent: "security",
    description: "Security awareness courses, assignments, and scores",
  },
  "security.my-training": {
    path: "/security/my-training",
    label: "My Training",
    parent: "security",
    description: "Security courses assigned to you",
  },
  "security.elevation": {
    path: "/security/elevation",
    label: "Admin Access Approvals",
    parent: "security",
    description: "Approve, deny and revoke temporary local admin access",
  },
  "security.elevation-settings": {
    path: "/security/elevation/settings",
    label: "Settings",
    parent: "security.elevation",
    description: "Durations, credential mode and notifications for admin access",
  },
  "security.my-elevation": {
    path: "/security/my-elevation",
    label: "My Admin Access",
    parent: "security",
    description: "Request temporary local admin access for your devices",
  },
  "security.software": {
    path: "/security/software",
    label: "Approved Software",
    parent: "security",
    description: "Apps users can request, and how Intune installs and updates them",
  },
  "security.software-updates": {
    path: "/security/software-updates",
    label: "Software Updates",
    parent: "security",
    description: "Winget update schedule, run now, and per-device update logs",
  },
  "security.vulnerabilities": {
    path: "/security/vulnerabilities",
    label: "Vulnerabilities",
    parent: "security",
    description: "CVEs on agent devices - Windows, desktop apps and npm packages",
  },
  "security.frameworks": {
    path: "/security/frameworks",
    label: "Frameworks (IMS)",
    parent: "security",
    description: "Compliance frameworks and certifications",
  },
  "security.frameworks.iso-27001": {
    path: "/security/frameworks/iso-27001",
    label: "ISO 27001",
    parent: "security.frameworks",
    description: "ISO/IEC 27001:2022 ISMS",
  },
  "security.frameworks.iso-27001.soa": {
    path: "/security/frameworks/iso-27001/soa",
    label: "Statement of Applicability",
    parent: "security.frameworks.iso-27001",
    description: "ISO 27001 Annex A control applicability",
  },
  "security.frameworks.iso-27001.controls": {
    path: "/security/frameworks/iso-27001/controls",
    label: "Annex A Controls",
    parent: "security.frameworks.iso-27001",
    description: "93 Annex A controls browser",
  },
  "security.frameworks.iso-27001.gaps": {
    path: "/security/frameworks/iso-27001/gaps",
    label: "Gap Analysis",
    parent: "security.frameworks.iso-27001",
    description: "Identify implementation gaps",
  },
  "security.frameworks.iso-27001.clauses": {
    path: "/security/frameworks/iso-27001/clauses",
    label: "ISMS Clauses (4-10)",
    parent: "security.frameworks.iso-27001",
    description: "Mandatory ISMS management system requirements",
  },
  "security.frameworks.iso-27001.evidence": {
    path: "/security/frameworks/iso-27001/evidence",
    label: "Evidence Matrix",
    parent: "security.frameworks.iso-27001",
    description: "Evidence coverage per SoA item",
  },
  "security.frameworks.soc-2": {
    path: "/security/frameworks/soc-2",
    label: "SOC 2",
    parent: "security.frameworks",
    description: "SOC 2 Type II compliance",
  },
  "security.frameworks.soc-2.criteria": {
    path: "/security/frameworks/soc-2/criteria",
    label: "Trust Criteria",
    parent: "security.frameworks.soc-2",
    description: "Trust Service Criteria mapping",
  },
  "security.frameworks.soc-2.evidence": {
    path: "/security/frameworks/soc-2/evidence",
    label: "Evidence Matrix",
    parent: "security.frameworks.soc-2",
    description: "Evidence requirements per criterion",
  },
  "security.frameworks.soc-2.gaps": {
    path: "/security/frameworks/soc-2/gaps",
    label: "Gap Analysis",
    parent: "security.frameworks.soc-2",
    description: "Audit readiness gaps",
  },
  "security.settings": {
    path: "/security/settings",
    label: "Settings",
    parent: "security",
    description: "Configure security module settings",
  },
  "security.audit-log": {
    path: "/security/audit-log",
    label: "Audit Log",
    parent: "security",
    description: "Activity history for security records",
  },
  
  // Assets
  assets: {
    path: "/assets",
    label: "Assets",
  },
  "assets.overview": {
    path: "/assets",
    label: "Overview",
    parent: "assets",
  },
  "assets.inventory": {
    path: "/assets/inventory",
    label: "Inventory",
    parent: "assets",
  },
  "assets.categories": {
    path: "/assets/categories",
    label: "Categories",
    parent: "assets",
  },
  "assets.assignments": {
    path: "/assets/assignments",
    label: "Assignments",
    parent: "assets",
  },
  "assets.maintenance": {
    path: "/assets/maintenance",
    label: "Maintenance",
    parent: "assets",
  },
  "assets.lifecycle": {
    path: "/assets/lifecycle",
    label: "Lifecycle",
    parent: "assets",
    description: "Asset lifecycle events and audit trail",
  },
  "assets.settings": {
    path: "/assets/settings",
    label: "Settings",
    parent: "assets",
    description: "Configure asset sync and integrations",
  },
  "assets.audit-log": {
    path: "/assets/audit-log",
    label: "Audit Log",
    parent: "assets",
    description: "Activity history for asset records",
  },
  
  // Docs
  docs: {
    path: "/docs",
    label: "Docs",
    description: "Organizational documentation, policies, and procedures",
  },
  "docs.documents": {
    path: "/docs/documents",
    label: "Document Library",
    parent: "docs",
    description: "All organizational documents (requires docs.documents.all permission)",
  },
  "docs.my-documents": {
    path: "/docs/my-documents",
    label: "My Documents",
    parent: "docs",
    description: "Documents assigned to you",
  },
  "docs.settings": {
    path: "/docs/settings",
    label: "Settings",
    parent: "docs",
    description: "Configure documentation module settings",
  },
  "docs.audit-log": {
    path: "/docs/audit-log",
    label: "Audit Log",
    parent: "docs",
    description: "Activity history for documentation records",
  },
  
  // Finance
  finance: {
    path: "/finance",
    label: "Finance",
  },
  
  // Vendors
  vendors: {
    path: "/vendors",
    label: "Vendors",
  },
  
  // Workflows
  workflows: {
    path: "/workflows",
    label: "Workflows",
  },
  "workflows.templates": {
    path: "/workflows/templates",
    label: "Templates",
    parent: "workflows",
    description: "Workflow template library",
  },
  "workflows.instances": {
    path: "/workflows/instances",
    label: "Active Workflows",
    parent: "workflows",
    description: "Running workflow instances",
  },
  "workflows.board": {
    path: "/workflows/board",
    label: "Board",
    parent: "workflows",
    description: "Kanban board view",
  },
  "workflows.tasks": {
    path: "/workflows/tasks",
    label: "My Tasks",
    parent: "workflows",
    description: "All tasks assigned to you",
  },
  "workflows.settings": {
    path: "/workflows/settings",
    label: "Settings",
    parent: "workflows",
    description: "Configure workflow settings",
  },
  "workflows.audit-log": {
    path: "/workflows/audit-log",
    label: "Audit Log",
    parent: "workflows",
    description: "Activity history for workflow records",
  },
  
  // Filing
  filing: {
    path: "/filing",
    label: "Filing",
    description: "File management across all modules",
  },
  "filing.files": {
    path: "/filing/files",
    label: "All Files",
    parent: "filing",
    description: "Browse and manage all files",
  },
  "filing.categories": {
    path: "/filing/categories",
    label: "Categories",
    parent: "filing",
    description: "File categories and storage configuration",
  },
  "filing.audit-log": {
    path: "/filing/audit-log",
    label: "Audit Log",
    parent: "filing",
    description: "Activity history for file operations",
  },
  
  // Settings
  settings: {
    path: "/settings",
    label: "Settings",
  },
  "settings.users": {
    path: "/settings/users",
    label: "Users",
    parent: "settings",
  },
  "settings.integrations": {
    path: "/settings/integrations",
    label: "Integrations",
    parent: "settings",
  },
  "settings.audit-log": {
    path: "/settings/audit-log",
    label: "Audit Log",
    parent: "settings",
  },
}

/**
 * Get breadcrumb trail for a path
 */
export function getBreadcrumbs(pathname: string): Array<{ label: string; href?: string }> {
  const breadcrumbs: Array<{ label: string; href?: string }> = []
  
  // Find matching route
  const route = Object.values(routes).find((r) => pathname.startsWith(r.path))
  
  if (!route) {
    return breadcrumbs
  }
  
  // Build breadcrumb trail by following parent chain
  let current: RouteConfig | undefined = route
  const trail: RouteConfig[] = []
  
  while (current) {
    trail.unshift(current)
    current = current.parent ? routes[current.parent] : undefined
  }
  
  // Convert to breadcrumb format
  trail.forEach((item, index) => {
    breadcrumbs.push({
      label: item.label,
      href: index < trail.length - 1 ? item.path : undefined, // Last item has no href
    })
  })
  
  // Handle detail pages (with IDs in path)
  const segments = pathname.split("/").filter(Boolean)
  const routeSegments = route.path.split("/").filter(Boolean)
  
  if (segments.length > routeSegments.length) {
    // There's an ID or additional segment
    const lastSegment = segments[segments.length - 1]
    
    // Don't add raw UUIDs to breadcrumbs, just indicate it's a detail view
    if (lastSegment.length > 20 || lastSegment.match(/^[a-f0-9-]{36}$/i)) {
      breadcrumbs.push({
        label: "Details",
      })
    } else {
      breadcrumbs.push({
        label: lastSegment.charAt(0).toUpperCase() + lastSegment.slice(1),
      })
    }
  }
  
  return breadcrumbs
}

/**
 * Get route by path
 */
export function getRoute(path: string): RouteConfig | undefined {
  return Object.values(routes).find((r) => r.path === path)
}

/**
 * Get all routes for a parent
 */
export function getChildRoutes(parentKey: string): RouteConfig[] {
  return Object.values(routes).filter((r) => r.parent === parentKey)
}

