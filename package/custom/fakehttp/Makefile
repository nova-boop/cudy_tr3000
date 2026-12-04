include $(TOPDIR)/rules.mk

PKG_NAME:=fakehttp
PKG_VERSION:=0.9.18
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0-or-later
PKG_LICENSE_FILES:=LICENSE

PKG_SOURCE:=0.9.18.tar.gz
PKG_SOURCE_URL:=https://github.com/MikeWang000000/FakeHTTP/archive/refs/tags/
PKG_HASH:=c95c4d46e122390b0dcfd8509c708a6fc6817fb3e325cb966bf81a62bae973be
PKG_BUILD_DIR:=$(BUILD_DIR)/FakeHTTP-$(PKG_VERSION)

include $(INCLUDE_DIR)/package.mk

define Package/fakehttp
  SECTION:=net
  CATEGORY:=Network
  TITLE:=Obfuscate TCP handshakes as HTTP(S) via NFQUEUE
  URL:=https://github.com/MikeWang000000/FakeHTTP
  DEPENDS:=+libnetfilter-queue +kmod-nft-queue +nftables-json +resolveip
endef

define Package/fakehttp/description
  FakeHTTP obfuscates the TCP handshake into HTTP/HTTPS-looking packets using
  Netfilter Queue. Only handshake packets for configured targets are queued;
  a dedicated nftables table (inet fakehttp_bypass) keeps it isolated from fw4.
endef

define Package/fakehttp/conffiles
/etc/config/fakehttp
endef

define Build/Compile
	$(TARGET_CC) $(TARGET_CPPFLAGS) $(TARGET_CFLAGS) -std=c99 -Wall \
		-I$(PKG_BUILD_DIR)/include \
		$(PKG_BUILD_DIR)/src/*.c \
		-o $(PKG_BUILD_DIR)/fakehttp \
		$(TARGET_LDFLAGS) -lnetfilter_queue -lnfnetlink -lmnl \
		-DVERSION=\"$(PKG_VERSION)\"
endef

define Package/fakehttp/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/fakehttp $(1)/usr/bin/fakehttp
	$(STRIP) $(1)/usr/bin/fakehttp

	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) ./files/fakehttp.config $(1)/etc/config/fakehttp

	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/fakehttp.init $(1)/etc/init.d/fakehttp

	$(INSTALL_DIR) $(1)/usr/libexec
	$(INSTALL_BIN) ./files/fakehttp-nft.sh $(1)/usr/libexec/fakehttp-nft.sh
endef

$(eval $(call BuildPackage,fakehttp))
