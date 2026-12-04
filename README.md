# CUDY TR3000 V1 114M Immortalwrt

# Version 
```text
  CUDY_TR3000_V1_114M_IM_MASTER:  tag immortalwrt master
  CUDY_TR3000_V1_114M_IM_V25.12.2:  tag immortalwrt v25.12.2
```

# Config
Config Buildinfo here: [config.buildinfo](https://github.com/nova-boop/cudy_tr3000/releases/download/CUDY_TR3000_V1_114M_IM_MASTER/config.buildinfo)
Config config here: [openwrt-tr3000.config](https://raw.githubusercontent.com/nova-boop/cudy_tr3000/refs/heads/main/OpenWrt-TR3000.config)

# Enable Slider switch Custom Configuration
```shell
# wifi ON/OFF
vim /etc/hotplug.d/button/buttons
```
# Reset Button Custom Configuration
```shell
# lt 2/s none;
# ge 2/s - 6/s reboot;
# ge 6/s ：jffs2reset -y && reboot
vim /etc/rc.button/reset
```

# Plug -in
固件实际内置的插件（与 `OpenWrt-TR3000.config` 一致）：
```text
luci-app-argon-config=y
luci-app-aurora-config=y
luci-app-autoreboot=y
luci-app-cloudflared=y
luci-app-ddns=y
luci-app-diskman=y
luci-app-eqosplus=y
luci-app-filemanager=y
luci-app-hd-idle=y
luci-app-https-dns-proxy=y
luci-app-natmapt=y
luci-app-oaf=y
luci-app-passwall=y
luci-app-passwall_INCLUDE_NaiveProxy=y
luci-app-passwall_INCLUDE_SingBox=y
luci-app-poweroff=y
luci-app-pushbot=y
luci-app-samba4=y
luci-app-socat=y
luci-app-timecontrol=y
luci-app-timewol=y
luci-app-ttyd=y
luci-app-uhttpd=y
luci-app-upnp=y
luci-app-usb-printer=y
luci-app-vlmcsd=y
luci-app-wifischedule=y
luci-app-wolplus=y
luci-proto-amneziawg=y
luci-proto-relay=y
luci-proto-wireguard=y
luci-theme-argon=y
luci-theme-aurora=y
```

未内置（需要时自行装）：`luci-app-turboacc`（MTK 硬件卸载，immortalwrt master 无对应包）、`luci-app-nft-qos`、`luci-app-adguardhome`、`luci-app-haproxy`。

注意：`luci-theme-bootstrap` 已改用 `luci-theme-argon` 作为默认主题。

# Actions-OpenWrt

[![LICENSE](https://img.shields.io/github/license/mashape/apistatus.svg?style=flat-square&label=LICENSE)](https://github.com/Qs315490/RedMi-AC2100-OpenWrt/blob/master/LICENSE)
![GitHub Stars](https://img.shields.io/github/stars/Qs315490/RedMi-AC2100-OpenWrt.svg?style=flat-square&label=Stars&logo=github)
![GitHub Forks](https://img.shields.io/github/forks/Qs315490/RedMi-AC2100-OpenWrt.svg?style=flat-square&label=Forks&logo=github)

Build OpenWrt using GitHub Actions

[Read the details in my blog (in Chinese) | 中文教程](https://p3terx.com/archives/build-openwrt-with-github-actions.html)


## info

- It may take a long time to create a `.config` file and build the OpenWrt firmware. Thus, before create repository to build your own firmware, you may check out if others have already built it which meet your needs by simply [search `Actions-Openwrt` in GitHub](https://github.com/search?q=Actions-openwrt).
- Add some meta info of your built firmware (such as firmware architecture and installed packages) to your repository introduction, this will save others' time.

## Acknowledgments

- [Microsoft Azure](https://azure.microsoft.com)
- [GitHub Actions](https://github.com/features/actions)
- [OpenWrt](https://github.com/openwrt/openwrt)
- [Immortalwrt](https://github.com/immortalwrt/immortalwrt)
- [Lean's OpenWrt](https://github.com/coolsnowwolf/lede)
- [tmate](https://github.com/tmate-io/tmate)
- [mxschmitt/action-tmate](https://github.com/mxschmitt/action-tmate)
- [csexton/debugger-action](https://github.com/csexton/debugger-action)
- [Cowtransfer](https://cowtransfer.com)
- [WeTransfer](https://wetransfer.com/)
- [Mikubill/transfer](https://github.com/Mikubill/transfer)
- [softprops/action-gh-release](https://github.com/softprops/action-gh-release)
- [ActionsRML/delete-workflow-runs](https://github.com/ActionsRML/delete-workflow-runs)
- [dev-drprasad/delete-older-releases](https://github.com/dev-drprasad/delete-older-releases)
- [peter-evans/repository-dispatch](https://github.com/peter-evans/repository-dispatch)

## License

[MIT](https://github.com/Qs315490/RedMi-AC2100-OpenWrt/blob/main/LICENSE) © [**P3TERX**](https://p3terx.com)
