// History Service — future HTTP endpoints
// Handled today by HistoryContext + localStorage
//
// GET    /history                               → getContinueWatching()
// GET    /history/:movieId                      → getProgress(movieId)
// PUT    /history/:movieId                      → updateProgress(movieId, progress, currentTimeMin, season?, episode?)
// DELETE /history                               → clearHistory()
