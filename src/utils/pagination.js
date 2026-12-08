// Mention IA : aide de Claude pour la limite, nous avions fait la pagination mais sans limite

export const pageOf = ({page = 1, limit} = {}) => (limit ? {skip: (page - 1) * limit, take: limit} : {});

const contains = (value) => ({contains: value, mode: "insensitive"});

export const searchWhere = (search, fields) => (search
    ? {AND: search.split(/\s+/).map((word) => ({OR: fields.map((field) => field(contains(word)))}))}
    : {});
