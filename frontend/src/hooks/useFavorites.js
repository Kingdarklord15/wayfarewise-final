import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../services/api";
import { authService } from "../services/authService";

export default function useFavorites() {
  const { isAuthed } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [favorites, setFavorites] = useState([]);

  useEffect(() => {
    if (!isAuthed) return setFavorites([]);
    authService.dashboard().then((d) => setFavorites(d.favorites)).catch(() => {});
    return undefined;
  }, [isAuthed]);

  const toggle = useCallback(
    async (destination) => {
      if (!isAuthed) {
        toast("Log in to save favourites.", "error");
        navigate("/login");
        return;
      }
      const name = destination.name;
      const isFav = favorites.includes(name);
      setFavorites((f) => (isFav ? f.filter((x) => x !== name) : [name, ...f]));
      try {
        if (isFav) await authService.unfavorite(name);
        else await authService.favorite(name);
        toast(isFav ? `Removed ${name} from favourites.` : `Saved ${name} to favourites.`);
      } catch (err) {
        setFavorites((f) => (isFav ? [name, ...f] : f.filter((x) => x !== name)));
        toast(errorMessage(err), "error");
      }
    },
    [isAuthed, favorites, toast, navigate]
  );

  return { favorites, toggle };
}
