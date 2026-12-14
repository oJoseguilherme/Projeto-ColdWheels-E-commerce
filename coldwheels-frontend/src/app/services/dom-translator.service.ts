import { DOCUMENT } from '@angular/common';
import { Injectable, NgZone, effect, inject } from '@angular/core';
import { CodigoIdioma, I18nService } from './i18n.service';

type MapaIdiomas = { en: string; es: string; fr: string };

const FRASES: Record<string, MapaIdiomas> = {
  // Header & Navegação
  'Início': { en: 'Home', es: 'Inicio', fr: 'Accueil' },
  'Busca': { en: 'Search', es: 'Búsqueda', fr: 'Recherche' },
  'Minha conta': { en: 'My account', es: 'Mi cuenta', fr: 'Mon compte' },
  'Minha Conta': { en: 'My Account', es: 'Mi Cuenta', fr: 'Mon Compte' },
  'Meus pedidos': { en: 'My orders', es: 'Mis pedidos', fr: 'Mes commandes' },
  'Meus Pedidos': { en: 'My Orders', es: 'Mis Pedidos', fr: 'Mes Commandes' },
  'Favoritos': { en: 'Favorites', es: 'Favoritos', fr: 'Favoris' },
  'Central de ajuda': { en: 'Help center', es: 'Centro de ayuda', fr: "Centre d'aide" },
  'Painel Admin': { en: 'Admin Panel', es: 'Panel Admin', fr: 'Panneau Admin' },
  'Buscas relacionadas:': { en: 'Related searches:', es: 'Búsquedas relacionadas:', fr: 'Recherches associées :' },
  'Buscar miniaturas, pistas, marcas e muito mais...': {
    en: 'Search die-cast cars, tracks, brands and more...',
    es: 'Buscar miniaturas, pistas, marcas y mucho más...',
    fr: 'Rechercher miniatures, circuits, marques et plus...'
  },

  // Rodapé
  'Loja oficial de miniaturas die-cast, pistas radicais e colecionáveis de alta velocidade. Envio protegido para todo o Brasil.': {
    en: 'Official store for die-cast miniatures, radical tracks and high-speed collectibles. Protected shipping nationwide.',
    es: 'Tienda oficial de miniaturas die-cast, pistas radicales y coleccionables de alta velocidad. Envío protegido a todo el país.',
    fr: 'Boutique officielle de miniatures die-cast, circuits radicaux et objets de collection. Livraison protégée.'
  },
  'Compra Segura': { en: 'Secure Purchase', es: 'Compra Segura', fr: 'Achat Sécurisé' },
  'Visão geral': { en: 'Overview', es: 'Resumen', fr: 'Aperçu' },
  'Meu carrinho': { en: 'My cart', es: 'Mi carrito', fr: 'Mon panier' },
  'Atendimento & Políticas': { en: 'Support & Policies', es: 'Atención y Políticas', fr: 'Support & Politiques' },
  'Perguntas frequentes': { en: 'FAQ', es: 'Preguntas frecuentes', fr: 'Questions fréquentes' },
  'Fale conosco': { en: 'Contact us', es: 'Contáctanos', fr: 'Nous contacter' },
  'Sobre a ColdWheels': { en: 'About ColdWheels', es: 'Sobre ColdWheels', fr: 'À propos de ColdWheels' },
  'Entrega e frete': { en: 'Delivery & shipping', es: 'Envío y entrega', fr: 'Livraison & port' },
  'Trocas e devoluções': { en: 'Returns & exchanges', es: 'Cambios y devoluciones', fr: 'Retours et échanges' },
  'Política de pagamento': { en: 'Payment policy', es: 'Política de pagos', fr: 'Politique de paiement' },
  'Privacidade': { en: 'Privacy', es: 'Privacidad', fr: 'Confidentialité' },
  'Termos de uso': { en: 'Terms of use', es: 'Términos de uso', fr: "Conditions d'utilisation" },
  'Preferências de cookies': { en: 'Cookie preferences', es: 'Preferencias de cookies', fr: 'Préférences de cookies' },
  '© 2026 ColdWheels Colecionáveis Ltda. Todos os direitos reservados.': {
    en: '© 2026 ColdWheels Collectibles Ltd. All rights reserved.',
    es: '© 2026 ColdWheels Coleccionables Ltda. Todos los derechos reservados.',
    fr: '© 2026 ColdWheels Collectibles Ltée. Tous droits réservés.'
  },

  // Busca / Catálogo / Filtros
  'Frete grátis': { en: 'Free shipping', es: 'Envío gratis', fr: 'Livraison gratuite' },
  'Tipo': { en: 'Type', es: 'Tipo', fr: 'Type' },
  'Todos os produtos': { en: 'All products', es: 'Todos los productos', fr: 'Tous les produits' },
  'Miniaturas Die-Cast': { en: 'Die-Cast Miniatures', es: 'Miniaturas Die-Cast', fr: 'Miniatures Die-Cast' },
  'Pistas & Loops': { en: 'Tracks & Loops', es: 'Pistas y Loops', fr: 'Circuits & Loops' },
  'PISTAS & LOOPS': { en: 'TRACKS & LOOPS', es: 'PISTAS Y LOOPS', fr: 'CIRCUITS & LOOPS' },
  'MINIATURAS DIE-CAST': { en: 'DIE-CAST MINIATURES', es: 'MINIATURAS DIE-CAST', fr: 'MINIATURES DIE-CAST' },
  'Preço': { en: 'Price', es: 'Precio', fr: 'Prix' },
  'Até R$ 50': { en: 'Up to R$ 50', es: 'Hasta R$ 50', fr: "Jusqu'à R$ 50" },
  'R$ 50 a R$ 150': { en: 'R$ 50 to R$ 150', es: 'R$ 50 a R$ 150', fr: 'R$ 50 à R$ 150' },
  'Mais de R$ 150': { en: 'Over R$ 150', es: 'Más de R$ 150', fr: 'Plus de R$ 150' },
  'Apenas em estoque': { en: 'In stock only', es: 'Solo en stock', fr: 'En stock uniquement' },
  'Ordenar por': { en: 'Sort by', es: 'Ordenar por', fr: 'Trier par' },
  'Mais relevantes': { en: 'Most relevant', es: 'Más relevantes', fr: 'Plus pertinents' },
  'Menor preço': { en: 'Lowest price', es: 'Menor precio', fr: 'Prix croissant' },
  'Maior preço': { en: 'Highest price', es: 'Mayor precio', fr: 'Prix décroissant' },
  'Mais vendidos': { en: 'Best sellers', es: 'Más vendidos', fr: 'Meilleures ventes' },
  'Melhor avaliados': { en: 'Top rated', es: 'Mejor valorados', fr: 'Mieux notés' },
  'Limpar filtros ×': { en: 'Clear filters ×', es: 'Limpiar filtros ×', fr: 'Effacer les filtres ×' },
  'NOVO': { en: 'NEW', es: 'NUEVO', fr: 'NOUVEAU' },
  'Em estoque': { en: 'In stock', es: 'En stock', fr: 'En stock' },
  'Produto indisponível no momento': { en: 'Product currently unavailable', es: 'Producto no disponible por el momento', fr: 'Produit indisponible pour le moment' },
  'Ver detalhes': { en: 'View details', es: 'Ver detalles', fr: 'Voir détails' },
  'Comprar agora': { en: 'Buy now', es: 'Comprar ahora', fr: 'Acheter maintenant' },
  'Adicionar ao carrinho': { en: 'Add to cart', es: 'Agregar al carrito', fr: 'Ajouter au panier' },
  'Todas as coleções': { en: 'All collections', es: 'Todas las colecciones', fr: 'Toutes les collections' },
  'Catálogo completo': { en: 'Full catalog', es: 'Catálogo completo', fr: 'Catalogue complet' },

  // Carrinho
  'Carrinho de compras': { en: 'Shopping cart', es: 'Carrito de compras', fr: 'Panier' },
  'Resumo da compra': { en: 'Order summary', es: 'Resumen de compra', fr: 'Résumé de commande' },
  'Desconto de produtos': { en: 'Product discount', es: 'Descuento de productos', fr: 'Remise produits' },
  'Envios': { en: 'Shipping', es: 'Envíos', fr: 'Livraison' },
  'Inserir código do cupom': { en: 'Enter coupon code', es: 'Ingresar código de cupón', fr: 'Saisir un code promo' },
  'Total': { en: 'Total', es: 'Total', fr: 'Total' },
  'Excluir': { en: 'Remove', es: 'Eliminar', fr: 'Supprimer' },
  'Salvar para mais tarde': { en: 'Save for later', es: 'Guardar para después', fr: 'Enregistrer pour plus tard' },
  'Compartilhar': { en: 'Share', es: 'Compartir', fr: 'Partager' },
  'Seu carrinho está vazio': { en: 'Your cart is empty', es: 'Tu carrito está vacío', fr: 'Votre panier est vide' },
  'Adicione produtos antes de iniciar o checkout.': {
    en: 'Add products before starting checkout.',
    es: 'Agrega productos antes de iniciar el pago.',
    fr: 'Ajoutez des produits avant de passer commande.'
  },
  'Ir para o catálogo': { en: 'Go to catalog', es: 'Ir al catálogo', fr: 'Aller au catalogue' },
  'Relacionado aos itens que você visualizou': {
    en: 'Related to items you viewed',
    es: 'Relacionado con los artículos que viste',
    fr: 'Lié aux articles que vous avez consultés'
  },

  // Checkout & Pagamento & Endereço
  'Identificação': { en: 'Identification', es: 'Identificación', fr: 'Identification' },
  'Entrega': { en: 'Delivery', es: 'Entrega', fr: 'Livraison' },
  'Pagamento': { en: 'Payment', es: 'Pago', fr: 'Paiement' },
  'Revisão': { en: 'Review', es: 'Revisión', fr: 'Révision' },
  'Identificação do comprador': { en: 'Buyer identification', es: 'Identificación del comprador', fr: "Identification de l'acheteur" },
  'Confira os dados da sua conta para continuar.': {
    en: 'Verify your account details to continue.',
    es: 'Verifica los datos de tu cuenta para continuar.',
    fr: 'Vérifiez les données de votre compte pour continuer.'
  },
  'Ambiente seguro': { en: 'Secure environment', es: 'Entorno seguro', fr: 'Environnement sécurisé' },
  'Nome completo': { en: 'Full name', es: 'Nombre completo', fr: 'Nom complet' },
  'E-mail': { en: 'Email', es: 'Correo electrónico', fr: 'E-mail' },
  'Voltar ao carrinho': { en: 'Back to cart', es: 'Volver al carrito', fr: 'Retour au panier' },
  'Continuar para entrega': { en: 'Continue to delivery', es: 'Continuar a entrega', fr: 'Continuer vers livraison' },
  '2. Endereço e modalidade de entrega': { en: '2. Delivery address and method', es: '2. Dirección y método de entrega', fr: '2. Adresse et mode de livraison' },
  '+ Novo endereço': { en: '+ New address', es: '+ Nueva dirección', fr: '+ Nouvelle adresse' },
  'Editar endereço': { en: 'Edit address', es: 'Editar dirección', fr: "Modifier l'adresse" },
  'Cadastrar novo endereço': { en: 'Add new address', es: 'Registrar nueva dirección', fr: 'Ajouter une adresse' },
  'Cadastrar endereço': { en: 'Add address', es: 'Registrar dirección', fr: 'Ajouter une adresse' },
  'Preencher automaticamente com link do Google Maps': {
    en: 'Auto-fill from Google Maps link',
    es: 'Autocompletar con enlace de Google Maps',
    fr: 'Remplir automatiquement via un lien Google Maps'
  },
  'Cole o link de Compartilhar do Google Maps (ex: https://maps.app.goo.gl/...)': {
    en: 'Paste the Google Maps Share link (e.g. https://maps.app.goo.gl/...)',
    es: 'Pega el enlace de Compartir de Google Maps (ej: https://maps.app.goo.gl/...)',
    fr: 'Collez le lien Partager de Google Maps (ex : https://maps.app.goo.gl/...)'
  },
  'Preencher': { en: 'Fill', es: 'Completar', fr: 'Remplir' },
  'Buscando...': { en: 'Searching...', es: 'Buscando...', fr: 'Recherche...' },
  'Apelido': { en: 'Label', es: 'Alias', fr: 'Libellé' },
  'Destinatário': { en: 'Recipient', es: 'Destinatario', fr: 'Destinataire' },
  'CEP': { en: 'ZIP Code', es: 'Código Postal', fr: 'Code postal' },
  'Buscar': { en: 'Search', es: 'Buscar', fr: 'Rechercher' },
  'Logradouro': { en: 'Street', es: 'Calle / Dirección', fr: 'Rue' },
  'Número': { en: 'Number', es: 'Número', fr: 'Numéro' },
  'Sem número': { en: 'No number', es: 'Sin número', fr: 'Sans numéro' },
  'Complemento': { en: 'Complement', es: 'Complemento', fr: 'Complément' },
  'Bairro': { en: 'Neighborhood', es: 'Barrio', fr: 'Quartier' },
  'Cidade': { en: 'City', es: 'Ciudad', fr: 'Ville' },
  'UF': { en: 'State', es: 'Estado', fr: 'État' },
  'Cancelar': { en: 'Cancel', es: 'Cancelar', fr: 'Annuler' },
  'Salvar endereço': { en: 'Save address', es: 'Guardar dirección', fr: "Enregistrer l'adresse" },
  'Salvar': { en: 'Save', es: 'Guardar', fr: 'Enregistrer' },
  'Editar': { en: 'Edit', es: 'Editar', fr: 'Modifier' },
  'Modalidade de entrega': { en: 'Delivery method', es: 'Modalidad de entrega', fr: 'Mode de livraison' },
  'Grátis': { en: 'Free', es: 'Gratis', fr: 'Gratuit' },
  'Voltar': { en: 'Back', es: 'Volver', fr: 'Retour' },
  'Continuar para pagamento': { en: 'Continue to payment', es: 'Continuar al pago', fr: 'Continuer vers paiement' },
  'Forma de pagamento': { en: 'Payment method', es: 'Forma de pago', fr: 'Mode de paiement' },
  'Como você prefere pagar?': { en: 'How would you like to pay?', es: '¿Cómo prefieres pagar?', fr: 'Comment souhaitez-vous payer ?' },
  'Pagamento à vista por transferência instantânea': {
    en: 'Instant payment via Pix transfer',
    es: 'Pago al contado por transferencia instantánea',
    fr: 'Paiement instantané par virement Pix'
  },
  'Pagamento à vista no cartão de crédito': {
    en: 'Credit card payment',
    es: 'Pago con tarjeta de crédito',
    fr: 'Paiement par carte bancaire'
  },
  'Pagamento à vista por boleto bancário': {
    en: 'Bank slip payment',
    es: 'Pago por boleto bancario',
    fr: 'Paiement par bordereau bancaire'
  },
  'Indisponível no momento': { en: 'Currently unavailable', es: 'No disponible por el momento', fr: 'Indisponible pour le moment' },
  'CPF do pagador': { en: 'Payer CPF (Tax ID)', es: 'CPF del pagador', fr: 'CPF du payeur' },
  '(obrigatório para gerar o Pix)': { en: '(required to generate Pix)', es: '(obligatorio para generar Pix)', fr: '(requis pour générer le Pix)' },
  'Salvar CPF': { en: 'Save CPF', es: 'Guardar CPF', fr: 'Enregistrer CPF' },
  'Salvando...': { en: 'Saving...', es: 'Guardando...', fr: 'Enregistrement...' },
  'CPF cadastrado e pronto para gerar o QR Code Pix.': {
    en: 'CPF saved and ready to generate the Pix QR Code.',
    es: 'CPF registrado y listo para generar el código QR Pix.',
    fr: 'CPF enregistré et prêt pour générer le QR Code Pix.'
  },
  'Salvo automaticamente na sua conta para os próximos pedidos.': {
    en: 'Automatically saved to your account for future orders.',
    es: 'Se guarda automáticamente en tu cuenta para próximos pedidos.',
    fr: 'Enregistré automatiquement dans votre compte pour vos prochaines commandes.'
  },
  'Cartão e boleto são demonstrativos. Nenhuma cobrança será gerada.': {
    en: 'Credit card and bank slip are for demonstration only. No charge will be made.',
    es: 'Tarjeta y boleto son demostrativos. No se generará ningún cobro.',
    fr: 'Carte et bordereau sont en mode démonstration. Aucun débit ne sera effectué.'
  },
  'Revisar pedido': { en: 'Review order', es: 'Revisar pedido', fr: 'Vérifier la commande' },
  '4. Revisão final do pedido': { en: '4. Final order review', es: '4. Revisión final del pedido', fr: '4. Vérification finale' },
  'Comprador': { en: 'Buyer', es: 'Comprador', fr: 'Acheteur' },
  'Confirmar pedido': { en: 'Confirm order', es: 'Confirmar pedido', fr: 'Confirmer la commande' },
  'Pagamento confirmado': { en: 'Payment confirmed', es: 'Pago confirmado', fr: 'Paiement confirmé' },
  'Pedido reservado': { en: 'Order reserved', es: 'Pedido reservado', fr: 'Commande réservée' },
  'Pedido registrado': { en: 'Order registered', es: 'Pedido registrado', fr: 'Commande enregistrée' },
  'O estoque foi reservado até a confirmação do pagamento.': {
    en: 'Stock has been reserved until payment is confirmed.',
    es: 'El stock fue reservado hasta confirmar el pago.',
    fr: 'Le stock est réservé en attendant la confirmation du paiement.'
  },
  'Total do pedido': { en: 'Order total', es: 'Total del pedido', fr: 'Total de la commande' },
  'Status': { en: 'Status', es: 'Estado', fr: 'Statut' },
  'Ver meus pedidos': { en: 'View my orders', es: 'Ver mis pedidos', fr: 'Voir mes commandes' },
  'Voltar para a loja': { en: 'Back to store', es: 'Volver a la tienda', fr: 'Retour à la boutique' },
  'Pagar com Pix': { en: 'Pay with Pix', es: 'Pagar con Pix', fr: 'Payer avec Pix' },
  'Escaneie o QR Code ou copie o código no aplicativo do seu banco.': {
    en: 'Scan the QR Code or copy the code in your bank app.',
    es: 'Escanea el código QR o copia el código en la app de tu banco.',
    fr: 'Scannez le QR Code ou copiez le code dans votre application bancaire.'
  },
  'Pix copia e cola': { en: 'Pix copy & paste', es: 'Pix copiar y pegar', fr: 'Pix copier-coller' },
  'Copiar código': { en: 'Copy code', es: 'Copiar código', fr: 'Copier le code' },
  'Aguardando confirmação do Mercado Pago…': {
    en: 'Waiting for Mercado Pago confirmation…',
    es: 'Esperando confirmación de Mercado Pago…',
    fr: 'En attente de confirmation de Mercado Pago…'
  },
  'Confirmar localização no mapa': { en: 'Confirm location on map', es: 'Confirmar ubicación en el mapa', fr: 'Confirmer la position sur la carte' },
  'Arraste o mapa para posicionar o marcador exatamente no local da entrega.': {
    en: 'Drag the map to place the pin at the exact delivery spot.',
    es: 'Arrastra el mapa para ubicar el marcador exactamente en el lugar de entrega.',
    fr: 'Faites glisser la carte pour placer le repère au point exact de livraison.'
  },
  'Usar minha localização': { en: 'Use my location', es: 'Usar mi ubicación', fr: 'Utiliser ma position' },
  'Localizando...': { en: 'Locating...', es: 'Localizando...', fr: 'Localisation...' },
  'Localizando endereço no mapa...': { en: 'Locating address on map...', es: 'Localizando dirección en el mapa...', fr: "Localisation de l'adresse..." },
  'Localização ajustada no mapa': { en: 'Location adjusted on map', es: 'Ubicación ajustada en el mapa', fr: 'Position ajustée sur la carte' },
  'Endereço informado': { en: 'Entered address', es: 'Dirección ingresada', fr: 'Adresse saisie' },
  'Confirmar localização e salvar': { en: 'Confirm location & save', es: 'Confirmar ubicación y guardar', fr: 'Confirmer et enregistrer' },

  // Meus Pedidos & Rastreamento
  'Acompanhe entregas, notas fiscais, comprovantes e solicite pós-venda.': {
    en: 'Track deliveries, invoices, receipts and manage your orders.',
    es: 'Sigue entregas, facturas, comprobantes y gestiona tus pedidos.',
    fr: 'Suivez vos livraisons, factures, reçus et gérez vos commandes.'
  },
  'Buscar nº do pedido ou produto...': {
    en: 'Search order # or product...',
    es: 'Buscar nº de pedido o producto...',
    fr: 'Rechercher n° de commande ou produit...'
  },
  'Todos os status (9 estados)': { en: 'All statuses', es: 'Todos los estados', fr: 'Tous les statuts' },
  'Rastrear entrega': { en: 'Track delivery', es: 'Rastrear entrega', fr: 'Suivre la livraison' },
  'Comprar novamente': { en: 'Buy again', es: 'Comprar de nuevo', fr: 'Acheter à nouveau' },
  'Nenhum pedido encontrado para este filtro.': {
    en: 'No orders found for this filter.',
    es: 'No se encontraron pedidos para este filtro.',
    fr: 'Aucune commande trouvée pour ce filtre.'
  },
  'Rastreamento em tempo real': { en: 'Real-time tracking', es: 'Rastreo en tiempo real', fr: 'Suivi en temps réel' },
  'Em deslocamento (ao vivo)': { en: 'On the way (live)', es: 'En camino (en vivo)', fr: 'En route (en direct)' },
  'Entrega concluída': { en: 'Delivery completed', es: 'Entrega completada', fr: 'Livraison terminée' },
  'Rastreamento encerrado': { en: 'Tracking ended', es: 'Rastreo finalizado', fr: 'Suivi terminé' },
  'Link expirado': { en: 'Link expired', es: 'Enlace expirado', fr: 'Lien expiré' },
  'Aguardando envio': { en: 'Awaiting shipment', es: 'Esperando envío', fr: "En attente d'expédition" },
  'Centralizar no entregador': { en: 'Center on driver', es: 'Centrar en el repartidor', fr: 'Centrer sur le livreur' },
  'Ver código da entrega': { en: 'View delivery code', es: 'Ver código de entrega', fr: 'Voir le code de livraison' },
  'Ocultar código': { en: 'Hide code', es: 'Ocultar código', fr: 'Masquer le code' },
  'Aguardando o GPS do entregador.': { en: 'Waiting for driver GPS.', es: 'Esperando el GPS del repartidor.', fr: 'En attente du GPS du livreur.' },
  'Aguardando pagamento': { en: 'Awaiting payment', es: 'Esperando pago', fr: 'En attente de paiement' },
  'Enviado': { en: 'Shipped', es: 'Enviado', fr: 'Expédié' },
  'Entregue': { en: 'Delivered', es: 'Entregado', fr: 'Livré' },
  'Cancelado': { en: 'Cancelled', es: 'Cancelado', fr: 'Annulé' },
  'Cartão de crédito': { en: 'Credit card', es: 'Tarjeta de crédito', fr: 'Carte de crédit' },
  'Boleto bancário': { en: 'Bank slip', es: 'Boleto bancario', fr: 'Bordereau bancaire' },

  // Garagem 3D / Minha Coleção
  'GARAGEM 3D · COLDWHEELS': { en: '3D GARAGE · COLDWHEELS', es: 'GARAJE 3D · COLDWHEELS', fr: 'GARAGE 3D · COLDWHEELS' },
  'Minha Coleção': { en: 'My Collection', es: 'Mi Colección', fr: 'Ma Collection' },
  'Garagem Vazia': { en: 'Empty Garage', es: 'Garaje Vacío', fr: 'Garage Vide' },
  'Explorar Carros': { en: 'Explore Cars', es: 'Explorar Autos', fr: 'Explorer les Voitures' },
  'Entrar ou criar conta': { en: 'Sign in or create account', es: 'Iniciar sesión o crear cuenta', fr: 'Se connecter ou créer un compte' },
  'CARRO DIE-CAST 3D': { en: '3D DIE-CAST CAR', es: 'AUTO DIE-CAST 3D', fr: 'VOITURE DIE-CAST 3D' },
  'Acompanhar entrega': { en: 'Track delivery', es: 'Seguir entrega', fr: 'Suivre la livraison' },
  'Preparando sua garagem 3D...': { en: 'Preparing your 3D garage...', es: 'Preparando tu garaje 3D...', fr: 'Préparation de votre garage 3D...' },
  'Arraste para girar 360° · Scroll para zoom': {
    en: 'Drag to rotate 360° · Scroll to zoom',
    es: 'Arrastra para girar 360° · Rueda para zoom',
    fr: 'Glissez pour pivoter 360° · Molette pour zoomer'
  },
  'Pausar rotação': { en: 'Pause rotation', es: 'Pausar rotación', fr: 'Mettre en pause' },
  'Girar automático': { en: 'Auto-rotate', es: 'Girar automático', fr: 'Rotation auto' },

  // Minha Conta
  'Dados pessoais': { en: 'Personal info', es: 'Datos personales', fr: 'Données personnelles' },
  'Endereços': { en: 'Addresses', es: 'Direcciones', fr: 'Adresses' },
  'Pagamentos': { en: 'Payments', es: 'Pagos', fr: 'Paiements' },
  'Notificações': { en: 'Notifications', es: 'Notificaciones', fr: 'Notifications' },
  'Preferências': { en: 'Preferences', es: 'Preferencias', fr: 'Préférences' },
  'Segurança': { en: 'Security', es: 'Seguridad', fr: 'Sécurité' },
  'Informações do seu perfil': { en: 'Your profile information', es: 'Información de tu perfil', fr: 'Informations de votre profil' },
  'Gerenciamento de endereços': { en: 'Address management', es: 'Gestión de direcciones', fr: 'Gestion des adresses' },
  'Padrão': { en: 'Default', es: 'Predeterminada', fr: 'Par défaut' },

  // Auth / Login
  'Entrar': { en: 'Sign in', es: 'Iniciar sesión', fr: 'Se connecter' },
  'Criar conta': { en: 'Create account', es: 'Crear cuenta', fr: 'Créer un compte' },
  'Continuar com o Google': { en: 'Continue with Google', es: 'Continuar con Google', fr: 'Continuer avec Google' },
  'Senha': { en: 'Password', es: 'Contraseña', fr: 'Mot de passe' },

  // Admin
  'Iniciar entrega / Gerar link': { en: 'Start delivery / Generate link', es: 'Iniciar entrega / Generar enlace', fr: 'Démarrer livraison / Lien' },
  'Copiar link do entregador': { en: 'Copy driver link', es: 'Copiar enlace del repartidor', fr: 'Copier lien livreur' },
  'Consultar localização': { en: 'View location', es: 'Consultar ubicación', fr: 'Voir la position' },
  'Encerrar / Revogar rastreamento': { en: 'End / Revoke tracking', es: 'Finalizar / Revocar rastreo', fr: 'Arrêter / Révoquer suivi' },
  'Entregue mediante código': { en: 'Delivered via code', es: 'Entregado con código', fr: 'Livré par code' },
  'PENDENTE': { en: 'PENDING', es: 'PENDIENTE', fr: 'EN ATTENTE' },
  'PAGO': { en: 'PAID', es: 'PAGADO', fr: 'PAYÉ' },
  'ENVIADO': { en: 'SHIPPED', es: 'ENVIADO', fr: 'EXPÉDIÉ' },
  'ENTREGUE': { en: 'DELIVERED', es: 'ENTREGADO', fr: 'LIVRÉ' },
  'CANCELADO': { en: 'CANCELLED', es: 'CANCELADO', fr: 'ANNULÉ' }
};

interface RegraPadrao {
  regex: RegExp;
  substituir: (idioma: 'en' | 'es' | 'fr', ...grupos: string[]) => string;
}

const REGRAS_DINAMICAS: RegraPadrao[] = [
  {
    regex: /^Meus [Pp]edidos \((\d+)\)$/,
    substituir: (i, n) => ({ en: `My Orders (${n})`, es: `Mis Pedidos (${n})`, fr: `Mes Commandes (${n})` }[i])
  },
  {
    regex: /^(\d+) resultado(s)?$/,
    substituir: (i, n) => ({
      en: `${n} ${n === '1' ? 'result' : 'results'}`,
      es: `${n} ${n === '1' ? 'resultado' : 'resultados'}`,
      fr: `${n} ${n === '1' ? 'résultat' : 'résultats'}`
    }[i])
  },
  {
    regex: /^(\d+) CARRINHOS? NA GARAGEM$/,
    substituir: (i, n) => ({
      en: `${n} ${n === '1' ? 'CAR' : 'CARS'} IN GARAGE`,
      es: `${n} ${n === '1' ? 'AUTO' : 'AUTOS'} EN EL GARAJE`,
      fr: `${n} ${n === '1' ? 'VOITURE' : 'VOITURES'} AU GARAGE`
    }[i])
  },
  {
    regex: /^(\d+)x NA GARAGEM$/,
    substituir: (i, n) => ({ en: `${n}x IN GARAGE`, es: `${n}x EN EL GARAJE`, fr: `${n}x AU GARAGE` }[i])
  },
  {
    regex: /^Produtos \((\d+)\)$/,
    substituir: (i, n) => ({ en: `Products (${n})`, es: `Productos (${n})`, fr: `Produits (${n})` }[i])
  },
  {
    regex: /^Continuar \((\d+)\)$/,
    substituir: (i, n) => ({ en: `Continue (${n})`, es: `Continuar (${n})`, fr: `Continuer (${n})` }[i])
  },
  {
    regex: /^Subtotal \((\d+) produtos?\):$/,
    substituir: (i, n) => ({ en: `Subtotal (${n} items):`, es: `Subtotal (${n} productos):`, fr: `Sous-total (${n} articles) :` }[i])
  },
  {
    regex: /^Economize (.+)$/,
    substituir: (i, v) => ({ en: `Save ${v}`, es: `Ahorra ${v}`, fr: `Économisez ${v}` }[i])
  },
  {
    regex: /^De: (.+)$/,
    substituir: (i, v) => ({ en: `From: ${v}`, es: `De: ${v}`, fr: `Au lieu de : ${v}` }[i])
  },
  {
    regex: /^Pedido (.+)$/,
    substituir: (i, v) => ({ en: `Order ${v}`, es: `Pedido ${v}`, fr: `Commande ${v}` }[i])
  },
  {
    regex: /^Destino: (.+)$/,
    substituir: (i, v) => ({ en: `Destination: ${v}`, es: `Destino: ${v}`, fr: `Destination : ${v}` }[i])
  },
  {
    regex: /^Última atualização:$/,
    substituir: (i) => ({ en: 'Last update:', es: 'Última actualización:', fr: 'Dernière mise à jour :' }[i])
  },
  {
    regex: /^Precisão: (.+)$/,
    substituir: (i, v) => ({ en: `Accuracy: ${v}`, es: `Precisión: ${v}`, fr: `Précision : ${v}` }[i])
  }
];

const TAGS_IGNORADAS = new Set([
  'SCRIPT', 'STYLE', 'NOSCRIPT', 'MAT-ICON', 'SVG', 'CODE', 'PRE', 'TEXTAREA', 'TITLE'
]);

const FRASES_NORMALIZADAS = new Map<string, MapaIdiomas>(
  Object.entries(FRASES).map(([k, v]) => [k.replace(/\s+/g, ' ').trim(), v])
);

@Injectable({ providedIn: 'root' })
export class DomTranslatorService {
  private readonly document = inject(DOCUMENT);
  private readonly i18n = inject(I18nService);
  private readonly ngZone = inject(NgZone);

  private readonly originaisTexto = new WeakMap<Text, string>();
  private readonly ultimoEscritoTexto = new WeakMap<Text, string>();
  private readonly originaisAtributo = new WeakMap<Element, Record<string, string>>();
  private readonly ultimoEscritoAtributo = new WeakMap<Element, Record<string, string>>();

  private observer: MutationObserver | null = null;
  private iniciado = false;
  private aplicando = false;
  private framePendente: number | null = null;

  constructor() {
    effect(() => {
      const codigo = this.i18n.idiomaAtual().code;
      if (this.iniciado) {
        this.agendarTraducaoCompleta(codigo);
      }
    });
  }

  iniciar(): void {
    if (this.iniciado || typeof MutationObserver === 'undefined' || !this.document.body) return;
    this.iniciado = true;

    this.ngZone.runOutsideAngular(() => {
      this.observer = new MutationObserver((mutacoes) => {
        if (this.aplicando) return;
        const codigo = this.i18n.idiomaAtual().code;
        if (codigo === 'pt-BR') return;

        for (const m of mutacoes) {
          if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
            this.processarNoTexto(m.target as Text, codigo);
          } else if (m.type === 'childList') {
            m.addedNodes.forEach((n) => this.processarArvore(n, codigo));
          } else if (m.type === 'attributes' && m.target instanceof Element && m.attributeName) {
            this.processarAtributo(m.target, m.attributeName, codigo);
          }
        }
      });

      this.observer.observe(this.document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['placeholder', 'title', 'aria-label']
      });

      this.agendarTraducaoCompleta(this.i18n.idiomaAtual().code);
    });
  }

  private agendarTraducaoCompleta(codigo: CodigoIdioma): void {
    if (typeof requestAnimationFrame === 'undefined') {
      this.traduzirDocumento(codigo);
      return;
    }
    if (this.framePendente !== null) cancelAnimationFrame(this.framePendente);
    this.framePendente = requestAnimationFrame(() => {
      this.framePendente = null;
      this.traduzirDocumento(codigo);
    });
  }

  private traduzirDocumento(codigo: CodigoIdioma): void {
    if (!this.document.body) return;
    this.aplicando = true;
    try {
      this.processarArvore(this.document.body, codigo);
    } finally {
      this.aplicando = false;
    }
  }

  private processarArvore(raiz: Node, codigo: CodigoIdioma): void {
    if (raiz.nodeType === Node.TEXT_NODE) {
      this.processarNoTexto(raiz as Text, codigo);
      return;
    }
    if (!(raiz instanceof Element)) return;
    if (this.deveIgnorarElemento(raiz)) return;

    this.processarAtributo(raiz, 'placeholder', codigo);
    this.processarAtributo(raiz, 'title', codigo);
    this.processarAtributo(raiz, 'aria-label', codigo);

    const walker = this.document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let atual: Node | null = walker.nextNode();
    while (atual) {
      if (atual.nodeType === Node.TEXT_NODE) {
        this.processarNoTexto(atual as Text, codigo);
      } else if (atual instanceof Element && !this.deveIgnorarElemento(atual)) {
        this.processarAtributo(atual, 'placeholder', codigo);
        this.processarAtributo(atual, 'title', codigo);
        this.processarAtributo(atual, 'aria-label', codigo);
      }
      atual = walker.nextNode();
    }
  }

  private deveIgnorarElemento(el: Element | null): boolean {
    let cur: Element | null = el;
    while (cur) {
      if (TAGS_IGNORADAS.has(cur.tagName)) return true;
      if (cur.hasAttribute('data-no-translate')) return true;
      if (cur.classList?.contains('material-icons') || cur.classList?.contains('material-symbols-outlined')) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  private processarNoTexto(node: Text, codigo: CodigoIdioma): void {
    if (this.deveIgnorarElemento(node.parentElement)) return;
    const valorAtual = node.nodeValue ?? '';
    if (!valorAtual.trim()) return;

    const ultimoEscrito = this.ultimoEscritoTexto.get(node);
    if (!this.originaisTexto.has(node) || (ultimoEscrito !== undefined && valorAtual !== ultimoEscrito)) {
      this.originaisTexto.set(node, valorAtual);
    }

    const original = this.originaisTexto.get(node) ?? valorAtual;
    if (codigo === 'pt-BR') {
      if (valorAtual !== original) {
        this.aplicando = true;
        node.nodeValue = original;
        this.ultimoEscritoTexto.set(node, original);
        this.aplicando = false;
      }
      return;
    }

    const traduzido = this.traduzirTextoPreservandoEspacos(original, codigo);
    if (traduzido !== null && traduzido !== valorAtual) {
      this.aplicando = true;
      node.nodeValue = traduzido;
      this.ultimoEscritoTexto.set(node, traduzido);
      this.aplicando = false;
    }
  }

  private processarAtributo(el: Element, attr: string, codigo: CodigoIdioma): void {
    const valorAtual = el.getAttribute(attr);
    if (!valorAtual || !valorAtual.trim()) return;

    let mapaOrig = this.originaisAtributo.get(el);
    if (!mapaOrig) {
      mapaOrig = {};
      this.originaisAtributo.set(el, mapaOrig);
    }
    let mapaUlt = this.ultimoEscritoAtributo.get(el);
    if (!mapaUlt) {
      mapaUlt = {};
      this.ultimoEscritoAtributo.set(el, mapaUlt);
    }

    if (!(attr in mapaOrig) || (attr in mapaUlt && valorAtual !== mapaUlt[attr])) {
      mapaOrig[attr] = valorAtual;
    }

    const original = mapaOrig[attr];
    if (codigo === 'pt-BR') {
      if (valorAtual !== original) {
        this.aplicando = true;
        el.setAttribute(attr, original);
        mapaUlt[attr] = original;
        this.aplicando = false;
      }
      return;
    }

    const traduzido = this.traduzirTextoPreservandoEspacos(original, codigo);
    if (traduzido !== null && traduzido !== valorAtual) {
      this.aplicando = true;
      el.setAttribute(attr, traduzido);
      mapaUlt[attr] = traduzido;
      this.aplicando = false;
    }
  }

  private traduzirTextoPreservandoEspacos(texto: string, codigo: CodigoIdioma): string | null {
    const idioma = this.chaveIdioma(codigo);
    if (!idioma) return null;

    const matchEspacos = texto.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!matchEspacos) return null;
    const [, inicio, miolo, fim] = matchEspacos;
    const limpo = miolo.replace(/\s+/g, ' ').trim();
    if (!limpo) return null;

    const exata = FRASES_NORMALIZADAS.get(limpo);
    if (exata) {
      return inicio + exata[idioma] + fim;
    }

    for (const regra of REGRAS_DINAMICAS) {
      const m = limpo.match(regra.regex);
      if (m) {
        return inicio + regra.substituir(idioma, ...m.slice(1)) + fim;
      }
    }

    // Tradução parcial para linhas compostas com separador " · " (ex: "Entregue · 1 item(ns) · R$ 49,90 · Boleto bancário · demonstração")
    if (limpo.includes(' · ')) {
      let alterou = false;
      const partes = limpo.split(' · ').map((parte) => {
        const sub = this.traduzirSegmentoComposto(parte.trim(), idioma);
        if (sub !== null) {
          alterou = true;
          return sub;
        }
        return parte;
      });
      if (alterou) {
        return inicio + partes.join(' · ') + fim;
      }
    }

    return null;
  }

  private traduzirSegmentoComposto(seg: string, idioma: 'en' | 'es' | 'fr'): string | null {
    const exata = FRASES_NORMALIZADAS.get(seg);
    if (exata) return exata[idioma];
    if (seg === 'demonstração') return { en: 'demo', es: 'demostración', fr: 'démo' }[idioma];
    const mItem = seg.match(/^(\d+) item\(ns\)$/);
    if (mItem) {
      const n = mItem[1];
      return { en: `${n} item(s)`, es: `${n} artículo(s)`, fr: `${n} article(s)` }[idioma];
    }
    const mPed = seg.match(/^Pedido (.+)$/);
    if (mPed) {
      return { en: `Order ${mPed[1]}`, es: `Pedido ${mPed[1]}`, fr: `Commande ${mPed[1]}` }[idioma];
    }
    return null;
  }

  private chaveIdioma(codigo: CodigoIdioma): 'en' | 'es' | 'fr' | null {
    switch (codigo) {
      case 'en-US': return 'en';
      case 'es-ES': return 'es';
      case 'fr-FR': return 'fr';
      default: return null;
    }
  }
}
