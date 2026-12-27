/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from "@adonisjs/core/services/router";
import { throttleLogin, throttleRegister } from "#start/limiter";

const AuthController = () => import("#controllers/auth_controller");
const GamesController = () => import("#controllers/games_controller");
const PlayersController = () => import("#controllers/players_controller");

router.get("/health", () => ({ status: "ok" }));

router.post("/auth/register", [AuthController, "register"]).use(throttleRegister);
router.post("/auth/login", [AuthController, "login"]).use(throttleLogin);
router.post("/auth/logout", [AuthController, "logout"]);
router.post("/auth/guest", [AuthController, "guest"]);
router.get("/auth/me", [AuthController, "me"]);

router.get("/players/:username", [PlayersController, "show"]);
router.get("/players/:username/games", [PlayersController, "games"]);
router.get("/players/:username/statistics", [PlayersController, "statistics"]);
router.get("/rankings/:category", [PlayersController, "ranking"]);

router.post("/games/create", [GamesController, "create"]);
router.get("/games/:id", [GamesController, "show"]);
router.post("/games/:id/join", [GamesController, "join"]);
router.post("/games/:id/move", [GamesController, "move"]);
router.post("/games/:id/abort", [GamesController, "abort"]);
router.post("/games/:id/resign", [GamesController, "resign"]);
router.post("/games/:id/draw", [GamesController, "offerDraw"]);
router.post("/games/:id/draw/decline", [GamesController, "declineDraw"]);
router.post("/games/:id/rematch", [GamesController, "offerRematch"]);
router.post("/games/:id/rematch/decline", [GamesController, "declineRematch"]);
router.post("/games/:id/messages", [GamesController, "sendMessage"]);
