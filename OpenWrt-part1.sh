#!/bin/bash
#
# Copyright (c) 2019-2020 P3TERX <https://p3terx.com>
#
# This is free software, licensed under the MIT License.
# See /LICENSE for more information.
#
# https://github.com/P3TERX/Actions-OpenWrt
# File name: OpenWrt-part1.sh
# Description: OpenWrt DIY script part 1 (Before Update feeds)
#

# upgrade gcc11
# sudo apt-get update && sudo apt-get upgrade -y
# sudo apt-get install software-properties-common -y
# sudo add-apt-repository ppa:ubuntu-toolchain-r/test -y
# sudo apt-get update
# sudo apt-get install gcc-11 g++-11 -y
# sudo update-alternatives --install /usr/bin/gcc gcc /usr/bin/gcc-11 60 --slave /usr/bin/g++ g++ /usr/bin/g++-11
# sudo update-alternatives --config gcc
# gcc --version

# 自定义函数
addFeeds(){
  if [ $# == 2 ];then
    echo src-git $1 $2 >> feeds.conf.default
  fi
}

function git_sparse_clone() {
  branch="$1" repourl="$2" && shift 2
  git clone --depth=1 -b $branch --single-branch --filter=blob:none --sparse $repourl
  repodir=$(echo $repourl | awk -F '/' '{print $(NF)}')
  cd $repodir && git sparse-checkout set $@
  mv -f $@ ../package
  cd .. && rm -rf $repodir
}

# 自定义软件包：luci-app-taoistfuchen（FakeHTTP + FakeSIP，aarch64_cortex-a53）
mkdir -p package/custom
rm -rf package/custom/fakehttp package/custom/luci-app-fakehttp package/custom/luci-app-taoistfuchen
git clone --depth=1 https://github.com/crackerfly/OpenWrt-TaoistFuchen.git /tmp/taoistfuchen
cp -rf /tmp/taoistfuchen/luci-app-taoistfuchen package/custom/
chmod 0755   package/custom/luci-app-taoistfuchen/root/etc/init.d/*   package/custom/luci-app-taoistfuchen/root/etc/hotplug.d/iface/99-taoistfuchen   package/custom/luci-app-taoistfuchen/root/etc/uci-defaults/99_taoistfuchen   package/custom/luci-app-taoistfuchen/root/usr/bin/fakehttp   package/custom/luci-app-taoistfuchen/root/usr/share/taoistfuchen/boot-delay-runner.sh   package/custom/luci-app-taoistfuchen/root/www/cgi-bin/taoistfuchen-upload
rm -rf /tmp/taoistfuchen


# top install
sed -i '1i\
src-git passwall_packages https://github.com/Openwrt-Passwall/openwrt-passwall-packages.git;main\
src-git passwall_luci https://github.com/Openwrt-Passwall/openwrt-passwall.git;main' feeds.conf.default

sed -i '1i\
src-git amneziawg https://github.com/this-username-has-been-taken/amneziawg-openwrt.git;master' feeds.conf.default

# turboacc
# curl -sSL https://raw.githubusercontent.com/mufeng05/turboacc/main/add_turboacc.sh -o add_turboacc.sh && bash add_turboacc.sh

# 关机
git clone --depth=1 https://github.com/esirplayground/luci-app-poweroff package/luci-app-poweroff

# luci-app-trafficctl (per-device monitor/limit/block/shape) - replaces eqosplus
echo " "
echo "Fetching luci-app-trafficctl from upstream..."
TRAFFICCTL_PKG="/tmp/luci-app-trafficctl-src"
rm -rf "$TRAFFICCTL_PKG"
if git clone --depth=1 https://github.com/YusDyr/luci-app-trafficctl.git "$TRAFFICCTL_PKG"; then
	rm -rf package/trafficctl package/luci-app-trafficctl
	cp -rf "$TRAFFICCTL_PKG/trafficctl" package/
	cp -rf "$TRAFFICCTL_PKG/luci-app-trafficctl" package/
	rm -rf "$TRAFFICCTL_PKG"
	echo "luci-app-trafficctl source copied to package/"
else
	echo "ERROR: failed to clone luci-app-trafficctl"
	exit 1
fi

# NFT版上网时间控制插件
git_sparse_clone main https://github.com/sirpdboy/luci-app-timecontrol luci-app-timecontrol

# 应用过滤
git clone -b v6.1.8  https://github.com/destan19/OpenAppFilter package/OpenAppFilter

# 钉钉推送
git clone --depth=1 https://github.com/zzsj0928/luci-app-pushbot package/luci-app-pushbot

# 端口转发 A luci app of socat for nftables
git_sparse_clone main https://github.com/chenmozhijin/luci-app-socat luci-app-socat

# 定时重启
# git clone https://github.com/zxl78585/luci-app-autoreboot.git package/luci-app-autoreboot

# 磁盘管理
# git clone --depth=1 https://github.com/lisaac/luci-app-diskman package/luci-app-diskman

# 温度插件
git clone --depth=1 https://github.com/gSpotx2f/luci-app-temp-status package/luci-app-temp-status

# 带宽监控+在线设备，相互依赖
# git_sparse_clone master https://github.com/haiibo/openwrt-packages luci-app-wrtbwmon wrtbwmon luci-app-onliner

# usb打印+网络唤醒Plus
git_sparse_clone master https://github.com/sundaqiang/openwrt-packages luci-app-wolplus
# git clone --depth=1 https://github.com/Dboykey/luci-app-usb-printer package/luci-app-usb-printer

# kms
# git_sparse_clone master https://github.com/DokiDuck/luci-app-vlmcsd luci-app-vlmcsd vlmcsd


# theme
git clone --depth=1  https://github.com/eamonxg/luci-theme-aurora package/luci-theme-aurora
git clone --depth=1  https://github.com/eamonxg/luci-app-aurora-config package/luci-app-aurora-config

git_sparse_clone openwrt-25.12  https://github.com/sbwml/luci-theme-argon luci-theme-argon luci-app-argon-config

# natmapt
git clone --depth 1 --branch master --single-branch --no-checkout https://github.com/muink/openwrt-stuntman.git package/stuntman
pushd package/stuntman
umask 022
git checkout
popd

git clone --depth 1 --branch master --single-branch --no-checkout https://github.com/muink/luci-app-natmapt.git package/luci-app-natmapt
pushd package/luci-app-natmapt
umask 022
git checkout
popd

git clone --depth 1 --branch master --single-branch --no-checkout https://github.com/muink/openwrt-natmapt.git package/natmapt
pushd package/natmapt
umask 022
git checkout
popd

# SMS tools
# git_sparse_clone master https://github.com/4IceG/luci-app-sms-tool luci-app-sms-tool sms-tool

# 
./scripts/feeds update -a
