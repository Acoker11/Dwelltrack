// Each role has its own home page. Used after login and by the route guards.
export function homePath(role) {
  return role === 'landlord' ? '/landlord' : '/tenant'
}
