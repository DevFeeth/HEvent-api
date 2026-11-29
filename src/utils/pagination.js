// Mention IA : aide de Claude pour la limite, nous avions fait la pagination mais sans limite

// Sans limit on renvoie tout (l'app mobile charge les listes en entier)
export const pageOf = ({page = 1, limit} = {}) => (limit ? {skip: (page - 1) * limit, take: limit} : {});

const contains = (value) => ({contains: value, mode: "insensitive"});

// Chaque mot doit être dans au moins un des champs : « olive orga » trouve Olive Orga
export const searchWhere = (search, fields) => (search
    ? {AND: search.split(/\s+/).map((word) => ({OR: fields.map((field) => field(contains(word)))}))}
    : {});
