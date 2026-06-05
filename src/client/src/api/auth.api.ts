// Auth Service — future HTTP endpoints
// Handled today by AuthContext + localStorage
//
// POST   /auth/login              → login(email, password)
// POST   /auth/register           → register(name, email, password)
// DELETE /auth/logout             → logout()
// GET    /profiles                → getProfiles()
// POST   /profiles                → addProfile(name, avatar, isKids)
// PUT    /profiles/:id            → editProfile(profileId, name, avatar)
// DELETE /profiles/:id            → deleteProfile(profileId)
// PUT    /users/me/credentials    → updateCredentials(email?, password?)
// PUT    /users/me/plan           → updatePlan(planId)
