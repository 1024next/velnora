package store

func (s *Store) CustomerActivity(userID int64) (CustomerActivity, error) {
	addresses, err := s.ListAddresses(userID)
	if err != nil {
		return CustomerActivity{}, err
	}
	favoriteIDs, err := s.ListFavorites(userID)
	if err != nil {
		return CustomerActivity{}, err
	}
	cart, err := s.ListCart(userID)
	if err != nil {
		return CustomerActivity{}, err
	}
	notices, err := s.ListNotices(userID)
	if err != nil {
		return CustomerActivity{}, err
	}
	names := map[string]string{}
	for _, product := range s.Catalog().Products {
		names[product.ID] = product.Name
	}
	favorites := make([]NamedRef, 0, len(favoriteIDs))
	for _, id := range favoriteIDs {
		favorites = append(favorites, NamedRef{ProductID: id, Name: names[id]})
	}
	cartView := make([]NamedRef, 0, len(cart))
	for _, line := range cart {
		cartView = append(cartView, NamedRef{ProductID: line.ProductID, Name: names[line.ProductID], Qty: line.Qty})
	}
	return CustomerActivity{Addresses: addresses, Favorites: favorites, Cart: cartView, Notices: notices}, nil
}
