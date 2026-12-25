/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import games from "#services/games";
import router from "@adonisjs/core/services/router";
import transmit from "@adonisjs/transmit/services/main";

transmit.registerRoutes();
transmit.authorize<{ id: string }>("games/:id", ({ identity }, { id }) => games.isPlayer(id, identity));

const AuthController = () => import("#controllers/auth_controller");
const GamesController = () => import("#controllers/games_controller");

router.post("/auth/register", [AuthController, "register"]);
router.post("/auth/login", [AuthController, "login"]);
router.post("/auth/logout", [AuthController, "logout"]);
router.get("/auth/me", [AuthController, "me"]);

router.post("/games/create", [GamesController, "create"]);
router.post("/games/:id/join", [GamesController, "join"]);
router.post("/games/:id/move", [GamesController, "move"]);
router.post("/games/:id/resign", [GamesController, "resign"]);
router.post("/games/:id/draw", [GamesController, "offerDraw"]);
router.post("/games/:id/draw/decline", [GamesController, "declineDraw"]);
