/**
 * Database Schema - Central export
 * All table definitions are exported from here
 */

export * from "./organizations"
export * from "./users"
export * from "./people"
// Export rbac except UserRole to avoid conflict with users.ts
export { 
  modules, 
  actions, 
  permissions, 
  roles, 
  rolePermissions, 
  userRoles,
  modulesRelations,
  actionsRelations,
  permissionsRelations,
  rolesRelations,
  rolePermissionsRelations,
  userRolesRelations,
  type Module,
  type NewModule,
  type Action,
  type NewAction,
  type Permission,
  type NewPermission,
  type Role,
  type NewRole,
  type RolePermission,
  type NewRolePermission,
  type UserRole as RbacUserRole,
  type NewUserRole,
} from "./rbac"
export * from "./integrations"
export * from "./scim"
export * from "./people-settings"
export * from "./audit"
export * from "./assets"
export * from "./assets-settings"
export * from "./workflows"
export * from "./teams"
export * from "./org-levels"
export * from "./org-roles"
export * from "./access-control"
export * from "./security"
export * from "./security-training"
export * from "./security-elevation"
export * from "./security-software"
export * from "./security-agent"
export * from "./security-policies"
export * from "./security-web-access"
export * from "./security-web-block"
export * from "./security-vault"
export * from "./security-vulnerabilities"
export * from "./docs"
export * from "./storage"